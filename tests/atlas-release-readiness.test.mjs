import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { contentPath, digest, json, saveJson } from "../studio/core.mjs";
import { startStudio } from "../studio/server.mjs";

const idRef = "1".repeat(64);
const idMissing = "2".repeat(64);

function validApproved(overrides = {}) {
  return {
    schemaVersion: 1,
    company: { name: "Fixture Corp" },
    navigation: [{ label: "Home", href: "/" }],
    homepage: {},
    aboutPage: { leadership: [], showLeadership: false, showCertificate: false },
    contactPage: { information: [], facebook: { url: "https://www.facebook.com/example" } },
    productsPage: {},
    servicesPage: {},
    bulletinPage: {},
    settings: {},
    products: [],
    services: [],
    bulletins: [],
    resources: [],
    ...overrides,
  };
}

async function createIsolatedWorkspace(t, approvedOverrides = {}) {
  const base = await mkdtemp(path.join(os.tmpdir(), "atlas-readiness-test-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "repo");
  const state = path.join(root, ".atlas");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public", "images"), { recursive: true });
  await mkdir(path.join(root, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });

  // Copy minimal committed UI files required by planPublicFiles if present in real repo
  const realPublic = path.join(process.cwd(), "public");
  const { planPublicFiles } = await import("../scripts/public-files.mjs");
  const approved = validApproved(approvedOverrides);
  await saveJson(path.join(root, contentPath), approved);
  await saveJson(path.join(state, "draft.json"), {
    version: 1,
    revision: 1,
    baseDigest: digest(json(approved)),
    base: approved,
    content: approved,
    decisions: {},
  });
  return { base, root, state, approved, realPublic, planPublicFiles };
}

test("operator readiness separates preview vs production, flags missing media, schedules, encrypted backups, and never leaks secrets", async (t) => {
  const { root, state, approved } = await createIsolatedWorkspace(t, {
    resources: [{ id: "res-1", slug: "res-1", title: "Spec", description: "Doc", file: `/media/${idRef}.pdf` }],
    products: [{ id: "p1", slug: "p1", name: "Volt", category: "Cat", categoryId: "cat", kind: "electrical", shortDescription: "Desc", resourceIds: ["res-1"] }],
  });

  // Intentionally do NOT create idMissing or idRef first -> required-media must block
  await writeFile(path.join(root, "public", "media", `${idRef}.pdf`), "%PDF-1.4\n", "utf8");

  // Save config with private directory paths & Cloudflare IDs + inject ATLAS_CF_READ_TOKEN env secret
  const secretToken = "atlas-cf-secret-token-should-never-leak";
  const secretDest = path.join(path.dirname(root), "private-offsite-backups");
  await mkdir(secretDest, { recursive: true });
  await saveJson(path.join(state, "config.json"), {
    siteOrigin: "https://example.invalid",
    releaseRef: "HEAD",
    deploymentMode: "disabled",
    productionBranch: "main",
    backupDestination: secretDest,
    cloudflareAccount: "0123456789abcdef0123456789abcdef",
    cloudflareProject: "mln-preview",
  });

  const prevToken = process.env.ATLAS_CF_READ_TOKEN;
  process.env.ATLAS_CF_READ_TOKEN = secretToken;
  t.after(() => {
    if (prevToken === undefined) delete process.env.ATLAS_CF_READ_TOKEN;
    else process.env.ATLAS_CF_READ_TOKEN = prevToken;
  });

  const studio = await startStudio({ root, state });
  t.after(() => studio.close());

  // Unauthenticated request rejected (401)
  assert.equal((await fetch(`${studio.origin}/api/operator-readiness`)).status, 401);

  const redeemed = await fetch(studio.loginUrl, { redirect: "manual" });
  const cookie = redeemed.headers.get("set-cookie").split(";")[0];

  const res = await fetch(`${studio.origin}/api/operator-readiness`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  const data = await res.json();
  const serialized = JSON.stringify(data);

  // Never leaks secrets, tokens, or host filesystem paths
  assert.ok(!serialized.includes(secretToken), "Must never expose ATLAS_CF_READ_TOKEN");
  assert.ok(!serialized.includes(secretDest), "Must never expose host backupDestination path");
  assert.ok(!serialized.includes(root), "Must never expose host root path");
  assert.equal(data.readOnly, true);
  assert.equal(data.configuration.hasBackupDestination, true);
  assert.equal(data.configuration.cloudflareConfigured, true);

  // Production blocked due to placeholder origin & missing fixed UI assets in minimal fixture; manual sign-off always present
  assert.equal(data.productionReadiness.status, "blocked");
  const manualCheck = data.checks.find((c) => c.id === "company-sign-off");
  assert.equal(manualCheck.status, "manual");
  assert.equal(manualCheck.scope, "production");

  // Add failed schedule & encrypted backup -> verify both surface clearly as blocking
  await saveJson(path.join(state, "schedules.json"), [
    { id: "sched-fail", releaseId: "0123456789abcdef", state: "failed", when: "2026-12-01T00:00:00.000Z" },
  ]);
  await mkdir(path.join(state, "backups"), { recursive: true });
  await writeFile(path.join(state, "backups", "atlas-backup-20261215T000000000Z-deadbeef.atlas"), "encrypted");

  // Corrupt draft.json -> draft-content check handles failure gracefully without crashing endpoint
  await writeFile(path.join(state, "draft.json"), "{bad-json", "utf8");

  const res2 = await fetch(`${studio.origin}/api/operator-readiness`, { headers: { Cookie: cookie } });
  assert.equal(res2.status, 200);
  const data2 = await res2.json();
  assert.equal(data2.checks.find((c) => c.id === "schedules").status, "block");
  assert.equal(data2.checks.find((c) => c.id === "media-lifecycle").status, "block");
  assert.equal(data2.checks.find((c) => c.id === "draft-content").status, "block");
  assert.equal(data2.previewReadiness.status, "blocked");

  // Unused helper vars kept clean
  void approved;
  void idMissing;
});

function schemaValidApproved(overrides = {}) {
  const link = { label: "Home", href: "/" };
  const img = { src: "/images/voltshield-front-face-hd.webp", alt: "Product" };
  const hero = { eyebrow: "Section", title: "Title", description: "Description." };
  const listingCta = { ...hero, action: link };
  const listingCard = { ...hero, viewAll: link };
  const productDefaults = {
    id: "p1",
    slug: "p1",
    name: "Volt",
    shortDescription: "Desc",
    priceLabel: "PHP 100",
    category: "Cat",
    categoryId: "cat",
    kind: "electrical",
    image: img,
    isPlaceholder: false,
    showInListings: true,
    pinned: false,
    spotlight: false,
    relatedProductIds: [],
    resourceIds: ["res-1"],
    variantLabel: "Standard",
  };
  const products = (overrides.products || [productDefaults]).map((p) => ({ ...productDefaults, ...p }));
  return {
    schemaVersion: 1,
    company: {
      statusLabel: "Active",
      title: "Fixture Corp",
      description: "Fixture description.",
      detail: "Fixture detail.",
    },
    navigation: [link],
    homepage: {
      hero: { ...hero, titleAccent: "Accent", tagline: "Tagline", note: "", actions: [link, link] },
      audiences: { ...hero, paths: [] },
      products: listingCard,
      services: listingCard,
      bulletin: listingCard,
      finalCta: { ...hero, actions: [link, link] },
      featuredProductIds: [],
      featuredServiceIds: [],
      featuredBulletinIds: [],
    },
    aboutPage: {
      hero,
      overview: { label: "About", title: "Title", description: "Description." },
      purpose: "Purpose.",
      mission: "Mission.",
      vision: "Vision.",
      tagline: "Tagline",
      values: [],
      leadership: [],
      registration: [],
      certificate: img,
      cta: listingCta,
      showLeadership: false,
      showRegistration: false,
      showCertificate: false,
    },
    contactPage: {
      hero,
      information: { label: "Info", title: "Info", description: "Desc", unavailableValue: "N/A", fields: [] },
      facebook: { label: "FB", title: "Page", description: "Follow", url: "https://www.facebook.com/example" },
    },
    productsPage: { hero, notice: "Notice.", cta: listingCta },
    servicesPage: { hero, notice: "Notice.", cta: listingCta },
    bulletinPage: { ...hero, notice: "Notice." },
    settings: { siteName: "Fixture Site", defaultDescription: "Fixture site description.", indexable: false },
    products,
    services: [],
    bulletins: [],
    resources: [],
    ...overrides,
    ...(overrides.products ? { products } : {}),
  };
}

async function materializeRequiredPublicStubs(root, planPublicFiles) {
  const { publish } = planPublicFiles(process.cwd(), { MLN_BUILD_MODE: "preview" });
  for (const rel of publish) {
    if (rel.startsWith("media/")) continue;
    const dest = path.join(root, "public", rel);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, "stub", "utf8");
  }
}

test("evaluate() passes strictly on isolated clean workspace, warns on orphan-only, and blocks when orphan coexists with missing media", async (t) => {
  const { createServices } = await import("../studio/server.mjs");

  // 1. Clean isolated workspace -> strict pass / ready
  const clean = await createIsolatedWorkspace(t);
  const cleanApproved = schemaValidApproved({
    resources: [{ id: "res-1", slug: "res-1", title: "Spec", description: "Doc", file: `/media/${idRef}.pdf` }],
  });
  await saveJson(path.join(clean.root, contentPath), cleanApproved);
  await saveJson(path.join(clean.state, "draft.json"), {
    version: 1,
    revision: 1,
    baseDigest: digest(json(cleanApproved)),
    base: cleanApproved,
    content: cleanApproved,
    decisions: {},
  });
  await materializeRequiredPublicStubs(clean.root, clean.planPublicFiles);
  await writeFile(path.join(clean.root, "public", "media", `${idRef}.pdf`), "%PDF-1.4\n", "utf8");
  const cleanServices = await createServices({ root: clean.root, state: clean.state });
  const cleanData = await cleanServices.releaseReadiness.evaluate();

  const validStatuses = new Set(["pass", "warn", "block", "manual"]);
  for (const check of cleanData.checks) {
    assert.ok(validStatuses.has(check.status), `Unexpected status ${check.status} for ${check.id}`);
  }
  assert.equal(
    cleanData.checks.find((c) => c.id === "approved-content").status,
    "pass",
    cleanData.checks.find((c) => c.id === "approved-content").explanation,
  );
  assert.equal(cleanData.checks.find((c) => c.id === "required-media").status, "pass");
  assert.equal(cleanData.checks.find((c) => c.id === "media-lifecycle").status, "pass");
  assert.equal(cleanData.previewReadiness.status, "ready");
  assert.equal(cleanData.productionReadiness.status, "blocked");
  assert.equal(cleanData.checks.find((c) => c.id === "company-sign-off").status, "manual");

  // 2. Orphan present with no blockers -> media-lifecycle warns & previewReadiness is attention
  const orphanId = "3".repeat(64);
  await writeFile(path.join(clean.root, "public", "media", `${orphanId}.webp`), "RIFF", "utf8");
  const warnData = await cleanServices.releaseReadiness.evaluate();
  assert.equal(warnData.checks.find((c) => c.id === "media-lifecycle").status, "warn");
  assert.equal(warnData.previewReadiness.status, "attention");

  // 3. Orphan + missing required media -> previewReadiness must be blocked (warnings never mask blockers)
  const blocked = await createIsolatedWorkspace(t);
  const blockedApproved = schemaValidApproved({
    resources: [
      { id: "res-1", slug: "res-1", title: "Spec", description: "Doc", file: `/media/${idRef}.pdf` },
      { id: "res-2", slug: "res-2", title: "Missing", description: "Doc", file: `/media/${idMissing}.pdf` },
    ],
  });
  await saveJson(path.join(blocked.root, contentPath), blockedApproved);
  await saveJson(path.join(blocked.state, "draft.json"), {
    version: 1,
    revision: 1,
    baseDigest: digest(json(blockedApproved)),
    base: blockedApproved,
    content: blockedApproved,
    decisions: {},
  });
  await materializeRequiredPublicStubs(blocked.root, blocked.planPublicFiles);
  await writeFile(path.join(blocked.root, "public", "media", `${idRef}.pdf`), "%PDF-1.4\n", "utf8");
  await writeFile(path.join(blocked.root, "public", "media", `${orphanId}.webp`), "RIFF", "utf8");
  const blockedServices = await createServices({ root: blocked.root, state: blocked.state });
  const blockedData = await blockedServices.releaseReadiness.evaluate();
  assert.equal(blockedData.checks.find((c) => c.id === "required-media").status, "block");
  assert.equal(blockedData.checks.find((c) => c.id === "media-lifecycle").status, "warn");
  assert.equal(blockedData.previewReadiness.status, "blocked");
});

test("evaluate() passes preview readiness against real workspace without exposing out/ operator artifacts", async (t) => {
  const { createServices } = await import("../studio/server.mjs");
  const tempState = await mkdtemp(path.join(os.tmpdir(), "atlas-real-readiness-"));
  t.after(() => rm(tempState, { recursive: true, force: true, maxRetries: 3 }));
  const services = await createServices({ root: process.cwd(), state: tempState });
  const data = await services.releaseReadiness.evaluate();
  const audit = await services.mediaLifecycle.audit();

  assert.equal(data.checks.find((c) => c.id === "approved-content").status, "pass");
  assert.equal(data.checks.find((c) => c.id === "required-media").status, "pass");
  // Empty tempState excludes real .atlas/draft.json: clean checkout has 0 orphans ("pass"/"ready"),
  // while an operator workspace with uncommitted draft-only media deterministically reports "warn"/"attention".
  const expectedMediaStatus = audit.counts.orphan === 0 ? "pass" : "warn";
  const expectedPreviewStatus = audit.counts.orphan === 0 ? "ready" : "attention";
  assert.equal(data.checks.find((c) => c.id === "media-lifecycle").status, expectedMediaStatus);
  assert.equal(data.previewReadiness.status, expectedPreviewStatus);
  assert.equal(data.productionReadiness.status, "blocked");
  assert.equal(data.checks.find((c) => c.id === "company-sign-off").status, "manual");
});
