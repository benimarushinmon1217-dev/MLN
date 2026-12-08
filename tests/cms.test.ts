import assert from "node:assert/strict";
import test from "node:test";
import { can, CMS_ROLES, isCmsRole, type CmsAction, type CmsRole } from "../src/lib/cms/permissions";
import { canEditContentItem, transitionContent } from "../src/lib/cms/workflow";
import { validateCmsContent } from "../src/lib/cms/content-validation";
import { validateMediaMetadata } from "../src/lib/cms/media-policy";
import { createCmsAuditEvent } from "../src/lib/cms/audit";
import { matchesSignature } from "../src/lib/cms/file-signature";
import { createInquiryHandler, getTrustedClientAddress } from "../src/lib/inquiries/handler";
import { parseInquiryInput } from "../src/lib/inquiries/validation";
import { canAcceptInquiryForm } from "../src/lib/inquiries/form-state";
import { createAdminInquiryRetryHandler } from "../src/lib/inquiries/admin-retry-handler";
import { NotificationDeliveryUncertainError, retryNotification, type RetryableInquiry } from "../src/lib/inquiries/retry-state-machine";
import { createPublicContentRevalidator } from "../src/lib/cms/public-cache";
import { resolveApprovedSiteOrigin, resolveCmsAuthRedirectOrigin } from "../src/lib/site-origin-core";
import { createCmsAuthCallbackDestination, exchangeCmsAuthCode } from "../src/lib/cms/auth-callback";
import { isCmsSetupComplete } from "../src/lib/cms/setup-status";
import { mapCmsAuthLoginError } from "../src/lib/cms/auth-login-error";
import { isPublicCmsContent } from "../src/lib/cms/public-visibility";

test("public CMS visibility includes publication time and excludes unpublication time", () => {
  const published = {
    status: "published",
    publish_at: "2026-12-08T13:02:00+08:00",
    unpublish_at: "2026-12-08T05:04:00Z",
  };
  const start = Date.parse(published.publish_at);
  const end = Date.parse(published.unpublish_at);
  assert.equal(isPublicCmsContent(published, start - 1), false);
  assert.equal(isPublicCmsContent(published, start), true);
  assert.equal(isPublicCmsContent(published, end - 1), true);
  assert.equal(isPublicCmsContent(published, end), false);
  for (const status of ["draft", "in_review", "archived"]) {
    assert.equal(isPublicCmsContent({ ...published, status }, start), false);
  }
  assert.equal(isPublicCmsContent({ ...published, publish_at: "invalid" }, start), false);
  assert.equal(isPublicCmsContent({ ...published, unpublish_at: "invalid" }, start), false);
  assert.equal(isPublicCmsContent({ status: "published", publish_at: null, unpublish_at: null }, start), true);
});

test("staff sign-in explains disabled email OTP without leaking provider details", () => {
  assert.deepEqual(mapCmsAuthLoginError("otp_disabled"), {
    status: 503,
    error: "Staff email sign-in is temporarily unavailable. Ask the MLN administrator to check email link sign-in configuration.",
  });
  assert.equal(mapCmsAuthLoginError("over_email_send_rate_limit").status, 429);
  assert.match(mapCmsAuthLoginError("user_not_found").error, /invited CMS staff account/);
  assert.equal(mapCmsAuthLoginError("otp_disabled").error.includes("otp_disabled"), false);
});

test("admin setup state reflects the server-side CMS configuration", () => {
  const configured = {
    MLN_PUBLIC_CMS_ENABLED: "true",
    NEXT_PUBLIC_SUPABASE_URL: "https://gmyjoupodijucedxhfgs.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable-test-key",
    SUPABASE_SECRET_KEY: "secret-test-key",
  };
  assert.equal(isCmsSetupComplete(configured), true);
  assert.equal(isCmsSetupComplete({ ...configured, SUPABASE_SECRET_KEY: "" }), false);
  assert.equal(isCmsSetupComplete({ ...configured, MLN_PUBLIC_CMS_ENABLED: "false" }), false);
  assert.equal(isCmsSetupComplete({ ...configured, NEXT_PUBLIC_SUPABASE_URL: "https://user@supabase.example" }), false);
});

test("Preview CMS auth redirects prefer the stable Vercel branch URL", () => {
  assert.equal(resolveCmsAuthRedirectOrigin({
    VERCEL_ENV: "preview",
    VERCEL_BRANCH_URL: "mln-review-git-codex-sprint-2.vercel.app",
    VERCEL_URL: "mln-review-random-hash.vercel.app",
    NEXT_PUBLIC_SITE_URL: "https://mln.example",
    NODE_ENV: "production",
  }), "https://mln-review-git-codex-sprint-2.vercel.app");
});

test("Preview auth redirects fail closed when the stable branch URL is missing", () => {
  assert.equal(resolveCmsAuthRedirectOrigin({
    VERCEL_ENV: "preview",
    VERCEL_URL: "mln-review-random-hash.vercel.app",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    NODE_ENV: "production",
  }), null);
  assert.equal(resolveCmsAuthRedirectOrigin({
    VERCEL_ENV: "preview",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    NODE_ENV: "production",
  }), null);
  assert.equal(resolveApprovedSiteOrigin({
    VERCEL_ENV: "preview",
    NEXT_PUBLIC_SITE_URL: "https://mln.example",
    NODE_ENV: "production",
  }), null);
  assert.equal(resolveCmsAuthRedirectOrigin({
    VERCEL: "1",
    VERCEL_BRANCH_URL: "mln-review-git-codex-sprint-2.vercel.app",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    NODE_ENV: "production",
  }), "https://mln-review-git-codex-sprint-2.vercel.app");
});

test("local authentication retains localhost while production rejects localhost origins", () => {
  assert.equal(resolveCmsAuthRedirectOrigin({ NEXT_PUBLIC_SITE_URL: "http://localhost:3100", NODE_ENV: "development" }), "http://localhost:3100");
  assert.equal(resolveCmsAuthRedirectOrigin({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000", NODE_ENV: "production" }), null);
  assert.equal(resolveApprovedSiteOrigin({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000", NODE_ENV: "production" }), null);
});

test("invalid or userinfo-bearing Preview hosts are rejected instead of redirected", () => {
  assert.equal(resolveCmsAuthRedirectOrigin({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "http://localhost:3000", NODE_ENV: "production" }), null);
  assert.equal(resolveCmsAuthRedirectOrigin({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "attacker@example.com", NODE_ENV: "production" }), null);
});

test("CMS auth callback stays on the selected origin and reports failure states", () => {
  assert.equal(createCmsAuthCallbackDestination("https://mln-review-git-codex-sprint-2.vercel.app").toString(), "https://mln-review-git-codex-sprint-2.vercel.app/admin");
  assert.equal(createCmsAuthCallbackDestination("https://mln-review-git-codex-sprint-2.vercel.app", "failed").searchParams.get("auth"), "failed");
  assert.equal(createCmsAuthCallbackDestination("https://mln-review-git-codex-sprint-2.vercel.app", "unavailable").searchParams.get("auth"), "unavailable");
  assert.throws(() => createCmsAuthCallbackDestination("https://example.com/path"));
  assert.throws(() => createCmsAuthCallbackDestination("https://user@example.com"));
});

test("CMS callback exchanges the authorization code and reports session exchange outcome", async () => {
  const codes: string[] = [];
  assert.equal(await exchangeCmsAuthCode({ auth: { exchangeCodeForSession: async (code) => { codes.push(code); return { error: null }; } } }, "opaque-test-code"), true);
  assert.equal(await exchangeCmsAuthCode({ auth: { exchangeCodeForSession: async (code) => { codes.push(code); return { error: new Error("exchange failed") }; } } }, "second-test-code"), false);
  assert.deepEqual(codes, ["opaque-test-code", "second-test-code"]);
});

test("CMS role matrix grants only the documented actions to each role", () => {
  const expected: Record<CmsRole, readonly CmsAction[]> = {
    super_admin: ["content:read", "content:create", "content:edit", "content:submit", "content:approve", "content:publish", "content:archive", "content:delete", "media:manage", "inquiries:read", "inquiries:retry", "roles:manage", "system:configure"],
    administrator: ["content:read", "content:create", "content:edit", "content:submit", "content:approve", "content:publish", "content:archive", "content:delete", "media:manage"],
    moderator: ["content:read", "content:create", "content:edit", "content:submit", "content:approve", "content:publish", "content:archive", "media:manage"],
    content_editor: ["content:read", "content:create", "content:edit", "content:submit", "media:manage"],
  };
  const actions: CmsAction[] = ["content:read", "content:create", "content:edit", "content:submit", "content:approve", "content:publish", "content:archive", "content:delete", "media:manage", "inquiries:read", "inquiries:retry", "roles:manage", "system:configure"];

  assert.deepEqual([...CMS_ROLES], Object.keys(expected));
  for (const role of CMS_ROLES) {
    assert.equal(isCmsRole(role), true);
    for (const action of actions) assert.equal(can(role, action), expected[role].includes(action), `${role} -> ${action}`);
  }
  assert.equal(isCmsRole("executive_admin"), false);
  assert.equal(can(null, "content:edit"), false);
  assert.equal(can(undefined, "inquiries:read"), false);
});

test("inquiry notification retry is same-origin and Super Administrator only", async () => {
  let retries = 0;
  const id = "d65a6bc0-9780-43fa-96b6-80a1a023b51e";
  const request = new Request("https://mln.example/api/admin/inquiries/" + id + "/retry", { method: "POST" });
  const handler = createAdminInquiryRetryHandler({
    getRole: async () => "super_admin",
    isSameOrigin: () => true,
    configured: () => true,
    retry: async (inquiryId) => { retries += 1; assert.equal(inquiryId, id); return "sent"; },
  });
  const sent = await handler(request, id);
  assert.equal(sent.status, 200);
  assert.equal(retries, 1);
  assert.deepEqual(await sent.json(), { ok: true, alreadySent: false });
  assert.equal(sent.headers.get("cache-control"), "no-store");

  const wrongOrigin = createAdminInquiryRetryHandler({
    getRole: async () => "super_admin", isSameOrigin: () => false, configured: () => true,
    retry: async () => { throw new Error("must not be called"); },
  });
  assert.equal((await wrongOrigin(request, id)).status, 403);

  const forbidden = createAdminInquiryRetryHandler({
    getRole: async () => "administrator", isSameOrigin: () => true, configured: () => true,
    retry: async () => { throw new Error("must not be called"); },
  });
  assert.equal((await forbidden(request, id)).status, 403);

  const invalidId = createAdminInquiryRetryHandler({
    getRole: async () => "super_admin", isSameOrigin: () => true, configured: () => true,
    retry: async () => { throw new Error("must not be called"); },
  });
  assert.equal((await invalidId(request, "not-an-id")).status, 400);

  const processing = createAdminInquiryRetryHandler({
    getRole: async () => "super_admin", isSameOrigin: () => true, configured: () => true,
    retry: async () => "processing",
  });
  assert.equal((await processing(request, id)).status, 409);

  const uncertain = createAdminInquiryRetryHandler({
    getRole: async () => "super_admin", isSameOrigin: () => true, configured: () => true,
    retry: async () => { throw new NotificationDeliveryUncertainError(); },
  });
  const uncertainResponse = await uncertain(request, id);
  assert.equal(uncertainResponse.status, 503);
  assert.match((await uncertainResponse.json()).error, /may have arrived.*avoid a duplicate/);
});

test("inquiry retry claims are exclusive under concurrent requests", async () => {
  const record: RetryableInquiry & { attemptedAt: string | null; attemptId: string | null } = {
    id: "inquiry-1", notification_status: "pending", attemptedAt: null, attemptId: null,
  };
  let sends = 0;
  let attemptCounter = 0;
  let releaseSend!: () => void;
  const sendGate = new Promise<void>((resolve) => { releaseSend = resolve; });
  const dependencies = {
    load: async () => ({ ...record }),
    claim: async (id: string, staleBefore: string, attemptedAt: string, attemptId: string) => {
      assert.equal(id, record.id);
      const available = ["pending", "failed"].includes(record.notification_status) ||
        (record.notification_status === "sending" && record.attemptedAt !== null && record.attemptedAt < staleBefore);
      if (!available) return false;
      record.notification_status = "sending";
      record.attemptedAt = attemptedAt;
      record.attemptId = attemptId;
      return true;
    },
    getStatus: async () => record.notification_status,
    send: async () => { sends += 1; await sendGate; },
    finish: async (_id: string, attemptId: string, status: "sent" | "failed") => {
      if (record.notification_status !== "sending" || record.attemptId !== attemptId) return false;
      record.notification_status = status;
      return true;
    },
    now: () => new Date("2026-12-05T00:00:00Z"),
    createAttemptId: () => `attempt-${++attemptCounter}`,
  };

  const first = retryNotification(record.id, dependencies);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(await retryNotification(record.id, dependencies), "processing");
  releaseSend();
  assert.equal(await first, "sent");
  assert.equal(sends, 1);
});

test("stale retry worker cannot overwrite a newer attempt result", async () => {
  const record: RetryableInquiry & { attemptedAt: string | null; attemptId: string | null } = {
    id: "inquiry-2", notification_status: "sending", attemptedAt: "2026-12-04T23:50:00Z", attemptId: "legacy-attempt",
  };
  let now = new Date("2026-12-05T00:00:00Z");
  let releaseFirstSend!: () => void;
  const firstSendGate = new Promise<void>((resolve) => { releaseFirstSend = resolve; });
  let claimNumber = 0;
  const dependencies = {
    load: async () => ({ ...record }),
    claim: async (id: string, staleBefore: string, attemptedAt: string) => {
      const attemptId = `attempt-${++claimNumber}`;
      if (id !== record.id || record.notification_status === "sent") return false;
      const available = record.notification_status === "pending" || record.notification_status === "failed" ||
        (record.notification_status === "sending" && record.attemptedAt !== null && record.attemptedAt < staleBefore);
      if (!available) return false;
      record.notification_status = "sending";
      record.attemptedAt = attemptedAt;
      record.attemptId = attemptId;
      return true;
    },
    getStatus: async () => record.notification_status,
    send: async (_inquiry: RetryableInquiry, attemptId: string) => {
      if (attemptId === "attempt-1") { await firstSendGate; throw new Error("late worker transport timeout"); }
    },
    finish: async (_id: string, attemptId: string, status: "sent" | "failed") => {
      if (record.notification_status !== "sending" || record.attemptId !== attemptId) return false;
      record.notification_status = status;
      return true;
    },
    now: () => now,
    createAttemptId: () => `attempt-${claimNumber + 1}`,
  };

  const first = retryNotification(record.id, dependencies);
  await new Promise((resolve) => setImmediate(resolve));
  now = new Date("2026-12-05T00:06:00Z");
  assert.equal(await retryNotification(record.id, dependencies), "sent");
  releaseFirstSend();
  assert.equal(await first, "already_sent");
  assert.equal(record.notification_status, "sent");
  assert.equal(record.attemptId, "attempt-2");
});

test("SMTP success followed by status persistence failure leaves a recoverable sending claim", async () => {
  const record: RetryableInquiry & { attemptId: string | null } = {
    id: "inquiry-3", notification_status: "pending", attemptId: null,
  };
  const finishedStatuses: string[] = [];
  let sends = 0;
  await assert.rejects(retryNotification(record.id, {
    load: async () => ({ ...record }),
    claim: async (_id, _staleBefore, _attemptedAt, attemptId) => {
      record.notification_status = "sending";
      record.attemptId = attemptId;
      return true;
    },
    getStatus: async () => record.notification_status,
    send: async () => { sends += 1; },
    finish: async (_id, _attemptId, status) => {
      finishedStatuses.push(status);
      throw new Error("database unavailable after SMTP accepted the email");
    },
    createAttemptId: () => "attempt-persist-failure",
  }), NotificationDeliveryUncertainError);
  assert.equal(sends, 1);
  assert.deepEqual(finishedStatuses, ["sent"]);
  assert.equal(record.notification_status, "sending");
});

test("ambiguous SMTP failure records failed only for its owner and exposes duplicate warning", async () => {
  const record: RetryableInquiry & { attemptId: string | null } = {
    id: "inquiry-4", notification_status: "pending", attemptId: null,
  };
  await assert.rejects(retryNotification(record.id, {
    load: async () => ({ ...record }),
    claim: async (_id, _staleBefore, _attemptedAt, attemptId) => {
      record.notification_status = "sending";
      record.attemptId = attemptId;
      return true;
    },
    getStatus: async () => record.notification_status,
    send: async () => { throw new Error("mock SMTP connection ended after DATA"); },
    finish: async (_id, attemptId, status) => {
      if (record.attemptId !== attemptId || record.notification_status !== "sending") return false;
      record.notification_status = status;
      return true;
    },
    createAttemptId: () => "attempt-ambiguous-smtp",
  }), (error: unknown) => error instanceof NotificationDeliveryUncertainError && /avoid a duplicate/.test(error.message));
  assert.equal(record.notification_status, "failed");
});

test("Vercel inquiry rate limiting trusts its single client-IP header, not arbitrary forwarding input", () => {
  assert.equal(getTrustedClientAddress(new Headers({ "x-real-ip": "203.0.113.7" }), false), "203.0.113.7");
  assert.equal(getTrustedClientAddress(new Headers({ "x-real-ip": "203.0.113.7, 192.0.2.1" }), false), null);
  assert.equal(getTrustedClientAddress(new Headers({ "x-forwarded-for": "198.51.100.9" }), false), null);
  assert.equal(getTrustedClientAddress(new Headers({ "x-forwarded-for": "198.51.100.9", "x-real-ip": "spoofed" }), false), null);
});

test("content lifecycle limits approval and publishing to authorized roles", () => {
  assert.equal(transitionContent("draft", "submit", "content_editor"), "in_review");
  assert.equal(transitionContent("in_review", "save_draft", "content_editor"), "draft");
  assert.throws(() => transitionContent("in_review", "publish", "content_editor"), /cannot perform/);
  assert.equal(transitionContent("in_review", "publish", "moderator"), "published");
  assert.equal(transitionContent("published", "archive", "super_admin"), "archived");
  assert.equal(transitionContent("published", "schedule_unpublish", "moderator"), "published");
  assert.throws(() => transitionContent("archived", "publish", "super_admin"), /cannot perform/);
});

test("content editors can edit only their own drafts and review submissions", () => {
  assert.equal(canEditContentItem("content_editor", "editor-1", "editor-1", "draft"), true);
  assert.equal(canEditContentItem("content_editor", "editor-1", "editor-1", "in_review"), true);
  assert.equal(canEditContentItem("content_editor", "editor-1", "editor-2", "draft"), false);
  assert.equal(canEditContentItem("content_editor", "editor-1", "editor-1", "published"), false);
  assert.equal(canEditContentItem("content_editor", "editor-1", "editor-1", "archived"), false);
  assert.equal(canEditContentItem("administrator", "admin-1", "editor-1", "published"), true);
});

test("CMS cache invalidation targets the homepage and matching public listing/detail routes", () => {
  const invalidated: Array<[string, "page" | "layout" | undefined]> = [];
  const revalidate = createPublicContentRevalidator((path, type) => invalidated.push([path, type]));

  revalidate("bulletin");
  assert.deepEqual(invalidated, [["/", "page"], ["/bulletin", "page"], ["/bulletin/[slug]", "page"]]);
  invalidated.length = 0;
  revalidate("product");
  assert.deepEqual(invalidated, [["/", "page"], ["/products", "page"], ["/products/[slug]", "page"]]);
});

test("content, media metadata, and uploaded file signatures are validated", () => {
  assert.deepEqual(validateCmsContent({ title: "News", slug: "new-story", summary: "Short", body: "Body" }), []);
  assert.ok(validateCmsContent({ title: " ", slug: "../admin", summary: "", body: "" }).length >= 4);
  assert.deepEqual(validateMediaMetadata({ name: "photo.webp", type: "image/webp", size: 100 }), []);
  assert.ok(validateMediaMetadata({ name: "../payload.svg", type: "image/svg+xml", size: 0 }).length >= 2);
  assert.ok(validateCmsContent(null).length > 0);
  assert.ok(validateMediaMetadata(null).length > 0);
  assert.equal(matchesSignature("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
  assert.equal(matchesSignature("application/pdf", new TextEncoder().encode("%PDF-1.7")), true);
  assert.equal(matchesSignature("image/png", new TextEncoder().encode("not png")), false);
  assert.equal(matchesSignature("image/svg+xml", new TextEncoder().encode("<svg/>")), false);
});

test("inquiry input is normalized and invalid or unconsented input is rejected", () => {
  const valid = parseInquiryInput({
    requestId: "d65a6bc0-9780-43fa-96b6-80a1a023b51e", name: "  Jane Doe ", email: " JANE@example.com ",
    contactNumber: "+63 912 345 6789", category: "product", message: " Please contact me. ", consent: true, website: "",
  });
  assert.equal(valid.data?.name, "Jane Doe");
  assert.equal(valid.data?.email, "jane@example.com");
  assert.equal(valid.data?.message, "Please contact me.");
  assert.equal(parseInquiryInput({ ...valid.data, consent: false }).errors.consent, "Please read and accept the privacy notice.");
  assert.ok(parseInquiryInput({ ...valid.data, email: "not-an-email" }).errors.email);
  assert.ok(parseInquiryInput({ ...valid.data, message: "x".repeat(5001) }).errors.message);
});

test("inquiry form accepts data only while the service, approved notice, and request are ready", () => {
  assert.equal(canAcceptInquiryForm({ active: false, hasApprovedPrivacyNotice: false, sending: false }), false);
  assert.equal(canAcceptInquiryForm({ active: true, hasApprovedPrivacyNotice: false, sending: false }), false);
  assert.equal(canAcceptInquiryForm({ active: true, hasApprovedPrivacyNotice: true, sending: true }), false);
  assert.equal(canAcceptInquiryForm({ active: true, hasApprovedPrivacyNotice: true, sending: false }), true);
});

test("inquiry endpoint enforces configuration, origin, server validation, spam checks and rate limits", async () => {
  let submissions = 0;
  let rateChecks = 0;
  const endpoint = createInquiryHandler({
    configured: true,
    rateLimit: async () => { rateChecks += 1; return true; },
    submit: async () => { submissions += 1; return "created"; },
  });
  const request = (body: object, headers: Record<string, string> = {}) => new Request("https://mln.example/api/inquiries", {
    method: "POST", headers: { Origin: "https://mln.example", "Content-Type": "application/json", "X-Real-IP": "203.0.113.7", ...headers }, body: JSON.stringify(body),
  });
  const valid = { requestId: "d65a6bc0-9780-43fa-96b6-80a1a023b51e", name: "Jane", email: "jane@example.com", contactNumber: "09123456789", category: "service", message: "Hello", consent: true, website: "" };
  assert.equal((await endpoint(request(valid, { Origin: "https://evil.example" }))).status, 403);
  assert.equal((await endpoint(request({ ...valid, email: "bad" }))).status, 400);
  assert.equal(submissions, 0);
  assert.equal((await endpoint(request({ ...valid, website: "bot" }))).status, 202);
  assert.equal(rateChecks, 0);
  assert.equal((await endpoint(request(valid))).status, 201);
  assert.equal(submissions, 1);
  assert.equal((await endpoint(request(valid, { "X-Real-IP": "203.0.113.7, 192.0.2.1" }))).status, 503);

  const deniedEndpoint = createInquiryHandler({ configured: true, rateLimit: async () => false, submit: async () => "created" });
  const denied = await deniedEndpoint(request({ ...valid, requestId: "51f60330-c4a1-4efb-9272-60b18e9d3f65" }));
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get("retry-after"), "900");
  assert.equal(denied.headers.get("cache-control"), "no-store");

  const unconfigured = createInquiryHandler({ configured: false, rateLimit: async () => true, submit: async () => "created" });
  assert.equal((await unconfigured(request(valid))).status, 503);

  const uncertainDelivery = createInquiryHandler({
    configured: true,
    rateLimit: async () => true,
    submit: async () => { throw new NotificationDeliveryUncertainError(); },
  });
  const uncertainResponse = await uncertainDelivery(request(valid));
  assert.equal(uncertainResponse.status, 503);
  assert.match((await uncertainResponse.json()).error, /saved.*could not be confirmed.*do not submit it again/);
});

test("audit events require actor, target, and valid timestamps", () => {
  assert.equal(createCmsAuditEvent({ actorId: "staff-1", action: "publish", targetType: "bulletin", targetId: "news-1", occurredAt: "2026-12-03T12:00:00Z" }).action, "publish");
  assert.throws(() => createCmsAuditEvent({ actorId: "", action: "publish", targetType: "bulletin", targetId: "news-1", occurredAt: "invalid" }), /actor/);
});
