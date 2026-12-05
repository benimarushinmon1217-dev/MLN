import assert from "node:assert/strict";
import test from "node:test";
import { can, isCmsRole } from "../src/lib/cms/permissions";
import { transitionContent } from "../src/lib/cms/workflow";
import { validateCmsContent } from "../src/lib/cms/content-validation";
import { validateMediaMetadata } from "../src/lib/cms/media-policy";
import { createCmsAuditEvent } from "../src/lib/cms/audit";
import { matchesSignature } from "../src/lib/cms/file-signature";
import { createInquiryHandler } from "../src/lib/inquiries/handler";
import { parseInquiryInput } from "../src/lib/inquiries/validation";
import { createAdminInquiryRetryHandler } from "../src/lib/inquiries/admin-retry-handler";
import { retryNotification, type RetryableInquiry } from "../src/lib/inquiries/retry-state-machine";
import { createPublicContentRevalidator } from "../src/lib/cms/public-cache";

test("CMS role boundaries reserve system configuration and role assignment for Super Administrator", () => {
  assert.equal(isCmsRole("super_admin"), true);
  assert.equal(isCmsRole("executive_admin"), false);
  assert.equal(can("super_admin", "roles:manage"), true);
  assert.equal(can("super_admin", "inquiries:read"), true);
  assert.equal(can("super_admin", "inquiries:retry"), true);
  assert.equal(can("administrator", "inquiries:read"), false);
  assert.equal(can("administrator", "inquiries:retry"), false);
  assert.equal(can("administrator", "content:publish"), true);
  assert.equal(can("administrator", "system:configure"), false);
  assert.equal(can("administrator", "roles:manage"), false);
  assert.equal(can("administrator", "content:delete"), true);
  assert.equal(can("moderator", "content:publish"), true);
  assert.equal(can("moderator", "content:delete"), false);
  assert.equal(can("moderator", "system:configure"), false);
  assert.equal(can("content_editor", "content:submit"), true);
  assert.equal(can("content_editor", "content:publish"), false);
  assert.equal(can(null, "content:edit"), false);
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
});

test("inquiry retry claims are exclusive under concurrent requests", async () => {
  const record: RetryableInquiry = { id: "inquiry-1", notification_status: "pending" };
  let sends = 0;
  let releaseSend!: () => void;
  const sendGate = new Promise<void>((resolve) => { releaseSend = resolve; });
  const dependencies = {
    load: async () => ({ ...record }),
    claim: async (id: string) => {
      assert.equal(id, record.id);
      if (!["pending", "failed"].includes(record.notification_status)) return false;
      record.notification_status = "sending";
      return true;
    },
    getStatus: async () => record.notification_status,
    send: async () => { sends += 1; await sendGate; record.notification_status = "sent"; },
    now: () => new Date("2026-12-05T00:00:00Z"),
  };

  const first = retryNotification(record.id, dependencies);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(await retryNotification(record.id, dependencies), "processing");
  releaseSend();
  assert.equal(await first, "sent");
  assert.equal(sends, 1);
});

test("inquiry retry recovers stale sending claims and propagates mock transport failure", async () => {
  const record: RetryableInquiry & { attemptedAt: string } = {
    id: "inquiry-2", notification_status: "sending", attemptedAt: "2026-12-04T23:50:00Z",
  };
  const now = () => new Date("2026-12-05T00:00:00Z");
  let sends = 0;
  const dependencies = {
    load: async () => ({ ...record }),
    claim: async (id: string, staleBefore: string, attemptedAt: string) => {
      if (id !== record.id || record.notification_status === "sent") return false;
      const available = record.notification_status === "pending" || record.notification_status === "failed" ||
        (record.notification_status === "sending" && record.attemptedAt < staleBefore);
      if (!available) return false;
      record.notification_status = "sending";
      record.attemptedAt = attemptedAt;
      return true;
    },
    getStatus: async () => record.notification_status,
    send: async () => { sends += 1; record.notification_status = "sent"; },
    now,
  };
  assert.equal(await retryNotification(record.id, dependencies), "sent");
  assert.equal(sends, 1);

  record.notification_status = "failed";
  await assert.rejects(retryNotification(record.id, {
    ...dependencies,
    send: async () => { record.notification_status = "failed"; throw new Error("mock transport unavailable"); },
  }), /mock transport unavailable/);
  assert.equal(record.notification_status, "failed");
  assert.equal(sends, 1);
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
});

test("audit events require actor, target, and valid timestamps", () => {
  assert.equal(createCmsAuditEvent({ actorId: "staff-1", action: "publish", targetType: "bulletin", targetId: "news-1", occurredAt: "2026-12-03T12:00:00Z" }).action, "publish");
  assert.throws(() => createCmsAuditEvent({ actorId: "", action: "publish", targetType: "bulletin", targetId: "news-1", occurredAt: "invalid" }), /actor/);
});
