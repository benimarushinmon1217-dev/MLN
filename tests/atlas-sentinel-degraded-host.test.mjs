import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { createBackupService } from "../studio/backup.mjs";
import { createConfig } from "../studio/config.mjs";
import { contentPath, lockState, saveJson } from "../studio/core.mjs";
import { createDraftStore } from "../studio/drafts.mjs";
import { createMediaLibrary } from "../studio/media.mjs";
import { createMediaLifecycle } from "../studio/media-lifecycle.mjs";
import { createPublishing } from "../studio/publishing.mjs";
import { createProductionBridge, RELEASE_STATES } from "../studio/production-bridge.mjs";
import { createReleaseReadiness } from "../studio/release-readiness.mjs";
import { createSchedules } from "../studio/schedules.mjs";

const execFileAsync = promisify(execFile);
const REPO_ROOT = process.cwd();

function validApproved() {
  return {
    schemaVersion: 1,
    company: { statusLabel: "Fixture", title: "MLN Degraded Fixture", description: "Desc.", detail: "Detail." },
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

async function makeFixtureWorkspace() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mln-sentinel-degraded-"));
  const root = path.join(dir, "repo");
  const state = path.join(dir, "state");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public", "images"), { recursive: true });
  await mkdir(path.join(root, "public", "media"), { recursive: true });
  await writeFile(path.join(root, "public", "images", "fixture.webp"), Buffer.from("RIFFfixtureWEBP"));
  await saveJson(path.join(root, contentPath), validApproved());
  await mkdir(state, { recursive: true });
  return { dir, root, state };
}

test("FM-05: workstation doctor degrades gracefully when FFmpeg is absent, Studio lock is held, and production ledger is corrupt", async () => {
  const { dir, state } = await makeFixtureWorkspace();
  const workstationScript = path.join(REPO_ROOT, "studio", "workstation.mjs");
  try {
    // 1. Absent FFmpeg binary in environment
    const missingEnv = {
      ...process.env,
      MLN_ATLAS_STATE: state,
      ATLAS_FFMPEG: path.join(dir, "missing-ffmpeg-binary"),
      ATLAS_TEST_FFMPEG: path.join(dir, "missing-ffmpeg-binary"),
    };
    const { stdout: absentOut } = await execFileAsync(process.execPath, [workstationScript, "doctor"], {
      cwd: REPO_ROOT,
      env: missingEnv,
    });
    const absentJson = JSON.parse(absentOut);
    assert.equal(absentJson.ffmpegConfigured, false);
    assert.equal(absentJson.holdingMode, true);
    assert.equal(absentJson.productionEnabled, false);
    assert.equal(absentJson.studioLockHeld, false);
    assert.equal(absentJson.ledgerHealthy, true);
    assert.equal(absentJson.ledgerError, null);
    assert.equal(absentJson.attestationKeyInitialized, false);

    // 2. Active Studio lock held concurrently
    const release = await lockState(state);
    try {
      const { stdout: lockedOut } = await execFileAsync(process.execPath, [workstationScript, "doctor"], {
        cwd: REPO_ROOT,
        env: missingEnv,
      });
      const lockedJson = JSON.parse(lockedOut);
      assert.equal(lockedJson.studioLockHeld, true);
      assert.equal(lockedJson.holdingMode, true);
      assert.equal(lockedJson.productionEnabled, false);
    } finally {
      await release();
    }

    // 3. Corrupt production ledger (state.json) fails closed in diagnostics without crashing
    await mkdir(path.join(state, "production"), { recursive: true });
    await writeFile(path.join(state, "production", "state.json"), "{corrupt-json", "utf8");
    const { stdout: corruptOut } = await execFileAsync(process.execPath, [workstationScript, "doctor"], {
      cwd: REPO_ROOT,
      env: missingEnv,
    });
    const corruptJson = JSON.parse(corruptOut);
    assert.equal(corruptJson.ledgerHealthy, false);
    assert.match(corruptJson.ledgerError, /corrupt or truncated/i);
    assert.equal(corruptJson.holdingMode, true);
    assert.equal(corruptJson.productionEnabled, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("FM-05: non-Git restored checkout builds verified candidates and readiness degrades cleanly without crashing", async () => {
  const { dir, root, state } = await makeFixtureWorkspace();
  try {
    const config = createConfig({ root, state });
    const drafts = createDraftStore({ root, state });
    const media = createMediaLibrary({ root, state });
    const mediaLifecycle = createMediaLifecycle({ root, state, drafts, media });
    const backup = createBackupService({ root, state });
    const publishing = createPublishing({ root, state, config, drafts, media });
    const schedules = createSchedules({ root, state, config, publishing });
    const productionBridge = createProductionBridge({ root, state, drafts, config, media });
    const releaseReadiness = createReleaseReadiness({
      root,
      drafts,
      config,
      publishing,
      schedules,
      backup,
      mediaLifecycle,
      operations: { async localReadiness() { return { ready: true, checks: [] }; } },
      productionBridge,
    });

    const candidate = await productionBridge.prepareCandidate({
      mode: "preview",
      buildExport: async ({ outputDir }) => {
        await createMinimalExport(outputDir);
      },
    });
    assert.equal(candidate.sourceIdentity.hasGit, false);
    assert.equal(candidate.sourceIdentity.gitHead, null);
    assert.equal(candidate.status, "verified");

    const readiness = await releaseReadiness.evaluate();
    assert.ok(Array.isArray(readiness.checks));
    assert.equal(readiness.checks.some((check) => check.id === "production-bridge"), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("FM-05: interrupted simulation reconciles cleanly and invalid backup destination leaves zero orphan staging directories", async () => {
  const { dir, root, state } = await makeFixtureWorkspace();
  try {
    const config = createConfig({ root, state });
    const drafts = createDraftStore({ root, state });
    const media = createMediaLibrary({ root, state });
    const backup = createBackupService({ root, state });
    const productionBridge = createProductionBridge({ root, state, drafts, config, media });

    await mkdir(path.join(state, "production"), { recursive: true });
    await saveJson(path.join(state, "production", "state.json"), {
      schemaVersion: 1,
      production: {
        currentState: RELEASE_STATES.UNCONFIGURED,
        activeCandidateId: null,
        latestVerifiedCandidateId: null,
        lastDeployment: null,
        deployments: [],
        updatedAt: null,
      },
      simulation: {
        currentState: RELEASE_STATES.DEPLOYING,
        activeCandidateId: "rc-20261215t000000-deadbeef",
        lastDeployment: null,
        inFlight: { candidateId: "rc-20261215t000000-deadbeef", startedAt: "2026-12-15T00:00:00.000Z" },
        deployments: [],
        updatedAt: "2026-12-15T00:00:00.000Z",
      },
    });

    const reconciled = await productionBridge.reconcileInterruptedSimulation();
    assert.equal(reconciled.reconciled, true);
    assert.equal(reconciled.currentState, RELEASE_STATES.REMOTE_STATE_UNKNOWN);

    const status = await productionBridge.getStatus();
    assert.equal(status.approvedVsDeployed.needsReconciliation, true);
    assert.equal(status.simulation.inFlight, null);

    // Invalid backup destination inside workspace root rejects before staging any .package-* directories
    const insideRoot = path.join(root, "unsafe-backup-dest");
    await assert.rejects(
      () => backup.create({ kind: "backup", password: "ValidPassphrase!2026", destination: insideRoot }),
      /outside this workspace/i,
    );
    const backupsDirEntries = await readdir(path.join(state, "backups")).catch(() => []);
    assert.equal(backupsDirEntries.some((entry) => entry.startsWith(".package-")), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
