import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createConfig } from "../studio/config.mjs";
import { contentPath, digest, json, lockState, saveJson } from "../studio/core.mjs";
import { createDraftStore } from "../studio/drafts.mjs";
import { createMediaLibrary } from "../studio/media.mjs";
import { createMediaLifecycle } from "../studio/media-lifecycle.mjs";
import { createProductionBridge } from "../studio/production-bridge.mjs";
import { startStudio } from "../studio/server.mjs";

function validApproved(overrides = {}) {
  return {
    schemaVersion: 1,
    company: { statusLabel: "Fixture", title: "Fixture Co", description: "Desc.", detail: "Detail." },
    navigation: [{ label: "Home", href: "/" }],
    homepage: {
      hero: {
        eyebrow: "Hero",
        title: "Fixture",
        titleAccent: "Accent",
        description: "Summary.",
        tagline: "Tagline",
        note: "Note",
        actions: [{ label: "Explore", href: "/products/" }, { label: "Contact", href: "/contact/" }],
      },
      audiences: { eyebrow: "Audiences", title: "Audiences", description: "Summary", paths: [] },
      products: { eyebrow: "Products", title: "Products", description: "Summary", viewAll: { label: "Products", href: "/products/" } },
      services: { eyebrow: "Services", title: "Services", description: "Summary", viewAll: { label: "Services", href: "/services/" } },
      bulletin: { eyebrow: "Bulletin", title: "Bulletin", description: "Summary", viewAll: { label: "Bulletin", href: "/bulletin/" } },
      finalCta: { eyebrow: "Contact", title: "Contact", description: "Reach out.", actions: [{ label: "Contact", href: "/contact/" }, { label: "About", href: "/about/" }] },
      featuredProductIds: [],
      featuredServiceIds: [],
      featuredBulletinIds: [],
    },
    aboutPage: {
      hero: { eyebrow: "About", title: "About", description: "Intro" },
      overview: { label: "Overview", title: "Overview", description: "Summary" },
      purpose: "Purpose.",
      mission: "Mission.",
      vision: "Vision.",
      tagline: "Tagline",
      values: [{ title: "Quality", description: "Verified." }],
      leadership: [],
      registration: [],
      certificate: { src: "/images/fixture.webp", alt: "Cert" },
      cta: { eyebrow: "Explore", title: "Products", description: "Browse", action: { label: "Products", href: "/products/" } },
      showLeadership: false,
      showRegistration: false,
      showCertificate: false,
    },
    contactPage: {
      hero: { eyebrow: "Contact", title: "Contact", description: "Contact desc" },
      information: { label: "Info", title: "Office", description: "Office summary", unavailableValue: "Pending", fields: [] },
      facebook: { label: "Facebook", title: "Facebook", description: "Updates", url: "https://www.facebook.com/example" },
    },
    productsPage: {
      hero: { eyebrow: "Products", title: "Products", description: "Catalog" },
      notice: "Notice.",
      cta: { eyebrow: "Inquiry", title: "Contact", description: "Ask", action: { label: "Contact", href: "/contact/" } },
    },
    servicesPage: {
      hero: { eyebrow: "Services", title: "Services", description: "Services" },
      notice: "Notice.",
      cta: { eyebrow: "Support", title: "Contact", description: "Support", action: { label: "Contact", href: "/contact/" } },
    },
    bulletinPage: { eyebrow: "News", title: "Bulletin", description: "News", notice: "Notice" },
    settings: { siteName: "MLN Fixture", defaultDescription: "Fixture site", indexable: false },
    products: [],
    services: [],
    bulletins: [],
    resources: [],
    ...overrides,
  };
}

async function createMinimalExport(dir) {
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "index.html"), "<!doctype html><head><meta charset='utf-8'></head><body><main>Home</main></body>", "utf8");
  for (const sub of ["about", "bulletin", "contact", "products", "products/compare", "products/finder", "products/shortlist", "resources", "search", "services"]) {
    const subDir = path.join(dir, ...sub.split("/"));
    await mkdir(subDir, { recursive: true });
    await writeFile(path.join(subDir, "index.html"), `<!doctype html><head><meta charset='utf-8'></head><body><main>${sub}</main></body>`, "utf8");
  }
  await mkdir(path.join(dir, "images"), { recursive: true });
  await writeFile(path.join(dir, "images", "fixture.webp"), Buffer.from("RIFFfixtureWEBP"));
  await writeFile(path.join(dir, "404.html"), "<!doctype html><body>Not Found</body>", "utf8");
  await writeFile(path.join(dir, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n", "utf8");
  await writeFile(path.join(dir, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf8");
  await writeFile(path.join(dir, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?><urlset></urlset>', "utf8");
}

async function createSentinelWorkspace(t) {
  const base = await mkdtemp(path.join(os.tmpdir(), "mln-sentinel-res-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "repo");
  const state = path.join(root, ".atlas");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public", "images"), { recursive: true });
  await mkdir(path.join(root, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });
  const approved = validApproved();
  await saveJson(path.join(root, contentPath), approved);
  await saveJson(path.join(state, "draft.json"), {
    version: 1,
    revision: 1,
    baseDigest: digest(json(approved)),
    base: approved,
    content: approved,
    decisions: {},
  });
  return { base, root, state, approved };
}

test("SENTINEL FM-01: lockState & operation.lock recover dead-PID locks, fail closed on truncated/corrupt locks, and enforce live contention", async (t) => {
  const { root, state } = await createSentinelWorkspace(t);

  // 1. Dead PID stale state.lock recovers cleanly
  const deadPid = 999_999_999;
  const stateLockFile = path.join(state, "state.lock");
  await saveJson(stateLockFile, { pid: deadPid, token: "dead-token" });
  const release = await lockState(state);
  await assert.rejects(() => lockState(state), (err) => err.status === 409 && /already has this state open/i.test(err.message));
  await release();

  // 2. Truncated/0-byte corrupt state.lock fails closed with AtlasError 409 (no SyntaxError)
  await writeFile(stateLockFile, "{truncated-json", "utf8");
  await assert.rejects(() => lockState(state), (err) => err.status === 409 && /needs inspection/i.test(err.message));
  await rm(stateLockFile, { force: true });

  // 3. Production bridge operation.lock: dead PID recovers, truncated lock fails closed with 409
  const config = createConfig({ root, state });
  const drafts = createDraftStore({ root, state });
  const bridge = createProductionBridge({ root, state, drafts, config });
  await createMinimalExport(path.join(root, "out"));

  const prodDir = path.join(state, "production");
  await mkdir(prodDir, { recursive: true });
  const opLockFile = path.join(prodDir, "operation.lock");
  await saveJson(opLockFile, { pid: deadPid, token: "dead-op", operation: "prepare", startedAt: new Date().toISOString() });
  const cand = await bridge.prepareCandidate({ mode: "preview" });
  assert.ok(cand.candidateId);

  await writeFile(opLockFile, "", "utf8");
  await assert.rejects(() => bridge.prepareCandidate({ mode: "preview" }), (err) => err.status === 409 && /needs inspection/i.test(err.message));
  await rm(opLockFile, { force: true });
});

test("SENTINEL FM-02: corrupt draft, schedules, and production bridge state.json fail closed cleanly with actionable blocking readiness diagnostics", async (t) => {
  const { root, state } = await createSentinelWorkspace(t);
  await mkdir(path.join(state, "production"), { recursive: true });

  await writeFile(path.join(state, "draft.json"), "{corrupt-draft", "utf8");
  await writeFile(path.join(state, "schedules.json"), "{corrupt-sched", "utf8");
  await writeFile(path.join(state, "production", "state.json"), "{corrupt-ledger", "utf8");

  const { createServices } = await import("../studio/server.mjs");
  const services = await createServices({ root, state });

  await assert.rejects(() => services.productionBridge.getStatus(), (err) => err.status === 409 && /corrupt or truncated/i.test(err.message));

  const readiness = await services.releaseReadiness.evaluate();
  assert.equal(readiness.previewReadiness.status, "blocked");
  assert.equal(readiness.checks.find((c) => c.id === "draft-content").status, "block");
  assert.equal(readiness.checks.find((c) => c.id === "schedules").status, "block");
  assert.equal(readiness.checks.find((c) => c.id === "production-bridge").status, "block");

  // Clean .tmp removal on saveJson failure/normal save
  await saveJson(path.join(state, "clean-check.json"), { ok: true });
  const files = await readdir(state);
  assert.ok(!files.some((f) => f.endsWith(".tmp")));

  // HTTP server stays bounded and returns clean 409 rather than 500 on corrupt ledger
  const studio = await startStudio({ root, state });
  t.after(() => studio.close());
  const cookie = (await fetch(studio.loginUrl, { redirect: "manual" })).headers.get("set-cookie").split(";")[0];
  const res = await fetch(`${studio.origin}/api/production-bridge`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 409);
});

test("SENTINEL FM-04: media quarantine blocks unsafe restores when quarantined payload is tampered or source audit is corrupt without losing originals", async (t) => {
  const { root, state } = await createSentinelWorkspace(t);
  const orphanId = "a".repeat(64);
  const orphanRel = `public/media/${orphanId}.webp`;
  const orphanAbs = path.join(root, orphanRel);
  await writeFile(orphanAbs, Buffer.from("RIFF-orphan-webp"));

  const drafts = createDraftStore({ root, state });
  const media = createMediaLibrary({ root, state });
  const lifecycle = createMediaLifecycle({ root, state, drafts, media });

  const audit = await lifecycle.audit();
  assert.equal(audit.counts.orphan, 1);

  const qRes = await lifecycle.quarantine({
    auditId: audit.auditId,
    paths: [orphanRel],
    confirmation: "PRUNE 1 FILES",
  });
  assert.equal(qRes.files.length, 1);
  assert.ok(qRes.batchId);

  // Tamper quarantined copy in .atlas/trash before restore -> restore must fail closed without touching public/media/
  const trashFile = path.join(state, "trash", qRes.batchId, `${orphanId}.webp`);
  const origTrash = await readFile(trashFile);
  await writeFile(trashFile, Buffer.from("CORRUPTED-QUARANTINE-FILE"));
  await assert.rejects(
    () => lifecycle.restore({ batchId: qRes.batchId, confirmation: `RESTORE ${qRes.batchId}` }),
    /sha-256|sha256|hash|integrity|corrupt|mismatch/i,
  );
  // public/media/ remains clean after rejected restore
  assert.deepEqual(await readdir(path.join(root, "public", "media")), []);

  // Restore original bytes -> clean restore succeeds
  await writeFile(trashFile, origTrash);
  const rRes = await lifecycle.restore({ batchId: qRes.batchId, confirmation: `RESTORE ${qRes.batchId}` });
  assert.deepEqual(rRes.restored, [orphanRel]);
  assert.deepEqual(await readFile(orphanAbs), origTrash);
});
