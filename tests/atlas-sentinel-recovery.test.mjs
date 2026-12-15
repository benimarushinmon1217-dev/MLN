import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createBackupService } from "../studio/backup.mjs";
import { createConfig } from "../studio/config.mjs";
import { cleanLog, contentPath, digest, saveJson } from "../studio/core.mjs";
import { createDraftStore } from "../studio/drafts.mjs";
import { createMediaLibrary } from "../studio/media.mjs";
import { createMediaLifecycle } from "../studio/media-lifecycle.mjs";
import { createPublishing } from "../studio/publishing.mjs";
import { createProductionBridge } from "../studio/production-bridge.mjs";
import { createReleaseReadiness } from "../studio/release-readiness.mjs";
import { createSchedules } from "../studio/schedules.mjs";

function validApproved() {
  return {
    schemaVersion: 1,
    company: { statusLabel: "Fixture", title: "MLN Recovery Fixture", description: "Desc.", detail: "Detail." },
    navigation: [{ label: "Home", href: "/" }],
    homepage: {
      hero: {
        eyebrow: "Hero",
        title: "Modern Life Network",
        titleAccent: "Fixture",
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

test("SENTINEL FM-03 & SEC-01 continuity: full backup restore achieves byte-exact parity, flags key_missing on restored workstation, and rotates keys safely", async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), "mln-sentinel-rec-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "workstation-a");
  const state = path.join(root, ".atlas");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public", "images"), { recursive: true });
  await mkdir(path.join(root, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });

  const approved = validApproved();
  await saveJson(path.join(root, contentPath), approved);
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["add", "src/content/approved.json"], { cwd: root });
  execFileSync("git", ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "init"], { cwd: root });

  const config = createConfig({ root, state });
  const drafts = createDraftStore({ root, state });
  const media = createMediaLibrary({ root, state });
  const backup = createBackupService({ root, state });
  const publishing = createPublishing({ root, state, config, drafts, media });
  const schedules = createSchedules({ root, state, config, publishing });
  await schedules.list();
  const bridgeA = createProductionBridge({ root, state, drafts, config });

  // Populate draft checkpoint, out/ export, and Ed25519 signed candidate
  const currentDraft = await drafts.get();
  await drafts.save({ revision: currentDraft.revision, content: approved, decisions: {}, checkpoint: true });
  await createMinimalExport(path.join(root, "out"));
  const candA = await bridgeA.prepareCandidate({ mode: "preview" });
  assert.equal(candA.attestation.status, "verified");
  const keyStatusA = await bridgeA.getAttestationKeyStatus();
  assert.equal(keyStatusA.initialized, true);

  // Create & verify encrypted backup, then restore into clean workstation-b and measure RTO
  const archive = await backup.create({ kind: "backup", password: "RecoveryDrillPassword!2026" });
  await backup.verify({ name: archive.name, password: "RecoveryDrillPassword!2026" });

  const restoredRoot = path.join(base, "workstation-b");
  const startedMs = Date.now();
  const restoreRes = await backup.restore({
    name: archive.name,
    password: "RecoveryDrillPassword!2026",
    destination: restoredRoot,
    confirmation: "RESTORE",
  });
  const restoreElapsedMs = Date.now() - startedMs;
  assert.ok(restoreRes.entries > 0);
  assert.ok(restoreElapsedMs < 15 * 60 * 1000, `Expected RTO << 15 min, got ${restoreElapsedMs}ms`);

  // Verify exact SHA-256 parity for approved & private authoring state
  const restoredState = path.join(restoredRoot, ".atlas");
  for (const rel of ["src/content/approved.json", ".atlas/draft.json", ".atlas/production/state.json"]) {
    const origBytes = await readFile(path.join(root, ...rel.split("/")));
    const restBytes = await readFile(path.join(restoredRoot, ...rel.split("/")));
    assert.equal(digest(restBytes), digest(origBytes), `SHA-256 mismatch on restored ${rel}`);
  }
  // SEC-01 invariant: .atlas/production/keys/ intentionally absent on restored workstation
  await assert.rejects(() => access(path.join(restoredState, "production", "keys", "workstation-ed25519.key.pem")));

  // Restored workstation verifies pre-restore candidate as fail-closed key_missing without crashing
  const configB = createConfig({ root: restoredRoot, state: restoredState });
  const draftsB = createDraftStore({ root: restoredRoot, state: restoredState });
  const mediaB = createMediaLibrary({ root: restoredRoot, state: restoredState });
  const lifecycleB = createMediaLifecycle({ root: restoredRoot, state: restoredState, drafts: draftsB, media: mediaB });
  const pubB = createPublishing({ root: restoredRoot, state: restoredState, config: configB, drafts: draftsB, media: mediaB });
  const schedB = createSchedules({ root: restoredRoot, state: restoredState, config: configB, publishing: pubB });
  const backupB = createBackupService({ root: restoredRoot, state: restoredState });
  const bridgeB = createProductionBridge({ root: restoredRoot, state: restoredState, drafts: draftsB, config: configB });
  const readinessB = createReleaseReadiness({
    root: restoredRoot,
    drafts: draftsB,
    config: configB,
    publishing: pubB,
    schedules: schedB,
    backup: backupB,
    mediaLifecycle: lifecycleB,
    operations: { localReadiness: async () => ({ baseMatches: true }) },
    productionBridge: bridgeB,
  });

  const postRestoreVerify = await bridgeB.verifyCandidate(candA.candidateId);
  assert.equal(postRestoreVerify.valid, false);
  assert.equal(postRestoreVerify.attestationFailed, true);
  assert.equal(postRestoreVerify.attestation.status, "key_missing");
  assert.equal(postRestoreVerify.attestation.keyMissing, true);
  const evalB = await readinessB.evaluate();
  assert.ok(Array.isArray(evalB.checks));

  // Preparing a fresh candidate on restored workstation initializes fresh Ed25519 key & verifies cleanly
  await createMinimalExport(path.join(restoredRoot, "out"));
  await new Promise((r) => setTimeout(r, 1050));
  const candB = await bridgeB.prepareCandidate({ mode: "preview" });
  assert.equal(candB.attestation.verified, true);
  assert.notEqual(candB.attestation.keyId, keyStatusA.keyId);

  // Explicit key rotation invalidates pre-rotation candidate (key_mismatch) & signs new candidate cleanly
  const rot = await bridgeB.rotateAttestationKey({ reason: "sentinel-drill" });
  assert.equal(rot.rotated, true);
  assert.equal(rot.previousKeyId, candB.attestation.keyId);
  assert.notEqual(rot.newKeyId, rot.previousKeyId);

  const histRaw = await readFile(path.join(restoredState, "production", "keys", "rotation-history.json"), "utf8");
  assert.ok(!histRaw.includes("BEGIN PRIVATE KEY"));
  assert.equal(cleanLog(JSON.stringify(rot)).includes("BEGIN PRIVATE KEY"), false);

  const staleKeyVerify = await bridgeB.verifyCandidate(candB.candidateId);
  assert.equal(staleKeyVerify.valid, false);
  assert.equal(staleKeyVerify.attestation.status, "key_mismatch");
  assert.equal(staleKeyVerify.attestation.keyMismatch, true);

  await new Promise((r) => setTimeout(r, 1050));
  const candB2 = await bridgeB.prepareCandidate({ mode: "preview" });
  assert.equal(candB2.attestation.keyId, rot.newKeyId);
  const verifyB2 = await bridgeB.verifyCandidate(candB2.candidateId);
  assert.equal(verifyB2.valid, true);
  assert.equal(verifyB2.attestation.verified, true);
});
