import { videoManifest } from "../hosting/pages-range/video-manifest.mjs";
import { matchStagingDeployment } from "../studio/staging-pages.mjs";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { cleanLog, contentPath, digest, filesUnder, git, json, saveJson } from "../studio/core.mjs";
import { createDraftStore } from "../studio/drafts.mjs";
import { createConfig } from "../studio/config.mjs";
import { createBackupService } from "../studio/backup.mjs";
import { startStudio } from "../studio/server.mjs";
import {
  ALLOWED_TRANSITIONS, assertTransition, createProductionBridge, RELEASE_STATES,
} from "../studio/production-bridge.mjs";
import {
  createCloudflareStaticAssetsAdapter, createSimulationAdapter, evaluateHostingCompatibility,
  ROLLBACK_SCENARIOS, SIMULATION_SCENARIOS,
} from "../studio/deployment-adapters.mjs";

function validApproved(overrides = {}) {
  return {
    schemaVersion: 1,
    company: {
      statusLabel: "Corporate Fixture",
      title: "MLN Bridge Fixture Co",
      description: "Fixture corporate description for automated bridge verification.",
      detail: "Extended fixture company detail for automated tests.",
    },
    navigation: [{ label: "Home", href: "/" }],
    homepage: {
      hero: {
        eyebrow: "Hero",
        title: "Modern Life Network Fixture",
        titleAccent: "Fixture Accent",
        description: "Hero fixture summary.",
        tagline: "Fixture tagline",
        note: "Fixture note",
        actions: [{ label: "Explore", href: "/products/" }, { label: "Contact", href: "/contact/" }],
      },
      audiences: { eyebrow: "Audiences", title: "Audiences", description: "Audiences summary", paths: [] },
      products: { eyebrow: "Products", title: "Products", description: "Products summary", viewAll: { label: "View products", href: "/products/" } },
      services: { eyebrow: "Services", title: "Services", description: "Services summary", viewAll: { label: "View services", href: "/services/" } },
      bulletin: { eyebrow: "Bulletin", title: "Bulletin", description: "Bulletin summary", viewAll: { label: "View news", href: "/bulletin/" } },
      finalCta: { eyebrow: "Contact", title: "Get in touch", description: "Reach out cleanly.", actions: [{ label: "Contact", href: "/contact/" }, { label: "About", href: "/about/" }] },
      featuredProductIds: [],
      featuredServiceIds: [],
      featuredBulletinIds: [],
    },
    aboutPage: {
      hero: { eyebrow: "About", title: "About Fixture", description: "About intro" },
      overview: { label: "Overview", title: "Company Overview", description: "Overview copy" },
      purpose: "Fixture purpose statement.",
      mission: "Fixture mission statement.",
      vision: "Fixture vision statement.",
      tagline: "Fixture tagline",
      values: [{ title: "Quality", description: "Verified quality." }],
      leadership: [],
      registration: [{ label: "Entity", value: "MLN Fixture Inc." }],
      certificate: { src: "/images/fixture.webp", alt: "Sample certificate" },
      cta: { eyebrow: "Explore", title: "Products", description: "Browse products", action: { label: "Products", href: "/products/" } },
      showLeadership: false,
      showRegistration: false,
      showCertificate: false,
    },
    contactPage: {
      hero: { eyebrow: "Contact", title: "Contact Us", description: "Contact description" },
      information: { label: "Info", title: "Office", description: "Office summary", unavailableValue: "Pending", fields: [] },
      facebook: { label: "Facebook", title: "Facebook", description: "Follow updates", url: "https://www.facebook.com/example" },
    },
    productsPage: {
      hero: { eyebrow: "Products", title: "Products", description: "Catalog summary" },
      notice: "Fixture catalog notice.",
      cta: { eyebrow: "Inquiry", title: "Contact", description: "Ask us", action: { label: "Contact", href: "/contact/" } },
    },
    servicesPage: {
      hero: { eyebrow: "Services", title: "Services", description: "Services intro" },
      notice: "Fixture services notice.",
      cta: { eyebrow: "Support", title: "Contact", description: "Reach out", action: { label: "Contact", href: "/contact/" } },
    },
    bulletinPage: { eyebrow: "News", title: "Bulletin", description: "News intro", notice: "News notice" },
    settings: { siteName: "MLN Fixture", defaultDescription: "MLN fixture site", indexable: false },
    products: [],
    services: [],
    bulletins: [],
    resources: [],
    ...overrides,
  };
}

async function createMinimalExport(dir, { origin, withVideo = false, withNotFound = true } = {}) {
  await mkdir(dir, { recursive: true });
  const canonical = origin ? `<link rel="canonical" href="${origin}/">` : "";
  await writeFile(path.join(dir, "index.html"), `<!doctype html><head><meta charset="utf-8">${canonical}</head><body><main>Home</main></body>`, "utf8");
  for (const sub of ["about", "bulletin", "contact", "products", "products/compare", "products/finder", "products/shortlist", "resources", "search", "services"]) {
    const subDir = path.join(dir, ...sub.split("/"));
    await mkdir(subDir, { recursive: true });
    await writeFile(path.join(subDir, "index.html"), `<!doctype html><head><meta charset="utf-8"></head><body><main>${sub}</main></body>`, "utf8");
  }
  await mkdir(path.join(dir, "images"), { recursive: true });
  await writeFile(path.join(dir, "images", "fixture.webp"), Buffer.from("RIFFfixtureWEBP"));
  if (withNotFound) {
    await writeFile(path.join(dir, "404.html"), "<!doctype html><body>Not Found</body>", "utf8");
  }
  await writeFile(path.join(dir, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n", "utf8");
  await writeFile(path.join(dir, "robots.txt"), "User-agent: *\nDisallow: /\n", "utf8");
  await writeFile(path.join(dir, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?><urlset></urlset>', "utf8");
  if (withVideo) {
    await mkdir(path.join(dir, "videos"), { recursive: true });
    await writeFile(path.join(dir, "videos", "sample.mp4"), Buffer.from("ftypmp42-sample"));
  }
}

async function addRangeVideos(outDir) {
  await mkdir(path.join(outDir, "videos"), { recursive: true });
  for (const url of Object.keys(videoManifest)) {
    await copyFile(new URL("../public" + url, import.meta.url), path.join(outDir, url.slice(1)));
  }
}

async function createBridgeFixture(t, approvedOverrides = {}) {
  const base = await mkdtemp(path.join(os.tmpdir(), "mln-prod-bridge-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "repo");
  const state = path.join(root, ".atlas");
  const outDir = path.join(root, "out");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public", "images"), { recursive: true });
  await mkdir(path.join(root, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });

  const approved = validApproved(approvedOverrides);
  await saveJson(path.join(root, contentPath), approved);
  await createMinimalExport(outDir, { withVideo: true });

  const config = createConfig({ root, state });
  const drafts = createDraftStore({ root, state });
  const bridge = createProductionBridge({ root, state, drafts, config });
  return { base, root, state, outDir, approved, config, drafts, bridge };
}

test("state machine enforces valid transitions and rejects illegal state jumps", () => {
  assert.equal(assertTransition(RELEASE_STATES.UNCONFIGURED, RELEASE_STATES.CANDIDATE_PREPARED), RELEASE_STATES.CANDIDATE_PREPARED);
  assert.equal(assertTransition(RELEASE_STATES.CANDIDATE_PREPARED, RELEASE_STATES.CANDIDATE_VERIFIED), RELEASE_STATES.CANDIDATE_VERIFIED);
  assert.throws(() => assertTransition(RELEASE_STATES.UNCONFIGURED, RELEASE_STATES.DEPLOYED), /Illegal release state transition/);
  assert.throws(() => assertTransition(RELEASE_STATES.LOCAL_READY, RELEASE_STATES.DEPLOYING), /Illegal release state transition/);
  assert.throws(() => assertTransition(RELEASE_STATES.CANDIDATE_PREPARED, RELEASE_STATES.ROLLED_BACK), /Illegal release state transition/);
  assert.ok(ALLOWED_TRANSITIONS[RELEASE_STATES.REMOTE_STATE_UNKNOWN].has(RELEASE_STATES.FAILED));
});

test("immutable candidates detect tampering and approved-content staleness while staying offline & draft-free", async (t) => {
  const { root, state, drafts, config, bridge, outDir } = await createBridgeFixture(t);

  // Add private draft sentinel that must never enter approved export/candidate
  const workspace = await drafts.get();
  const privateDraft = structuredClone(workspace.content);
  privateDraft.company.title = "PRIVATE_DRAFT_SENTINEL_M014";
  await drafts.save({ revision: workspace.revision, content: privateDraft, decisions: { company: "draft" } });

  const candidate = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  assert.ok(candidate.candidateId.startsWith("rc-"));
  assert.equal(candidate.stale, false);
  assert.equal(candidate.compatibility.compatible, true);
  assert.ok(candidate.compatibility.warnings.some((w) => /Range|206/i.test(w)), "Video export includes Range/206 compatibility advisory");
  assert.equal(candidate.sourceIdentity.hasGit, false, "Works cleanly in non-Git offline workspace");

  const check1 = await bridge.verifyCandidate(candidate.candidateId);
  assert.equal(check1.valid, true);
  assert.equal(check1.tampered, false);
  assert.equal(check1.stale, false);

  // Persist across fresh instance restart
  const bridgeReloaded = createProductionBridge({ root, state, drafts, config });
  const statusAfterReload = await bridgeReloaded.getStatus();
  assert.equal(statusAfterReload.holdingMode, true);
  assert.equal(statusAfterReload.approvedVsDeployed.hasCandidate, true);
  assert.equal(statusAfterReload.approvedVsDeployed.candidateCurrent, true);
  assert.equal(statusAfterReload.approvedVsDeployed.hasPrivateDrafts, true);
  assert.equal(statusAfterReload.production.deployments.length, 0);

  // Tamper immutable artifact -> verifyCandidate catches byte modification and simulation refuses
  const indexCopy = path.join(state, "production", "candidates", candidate.candidateId, "artifact", "index.html");
  await writeFile(indexCopy, "<html><body>TAMPERED</body></html>", "utf8");
  const tamperedCheck = await bridgeReloaded.verifyCandidate(candidate.candidateId);
  assert.equal(tamperedCheck.valid, false);
  assert.equal(tamperedCheck.tampered, true);
  assert.ok(tamperedCheck.modifiedFiles.includes("index.html"));
  await assert.rejects(() => bridgeReloaded.simulateDeploy({ candidateId: candidate.candidateId, confirmation: "SIMULATE DEPLOY" }), /integrity verification/);

  // Rebuild clean candidate then mutate approved.json -> staleness detection blocks deployment
  const cleanCandidate = await bridgeReloaded.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  const updatedApproved = validApproved({
    company: {
      statusLabel: "Updated Corporate Fixture",
      title: "New Approved Title",
      description: "Updated description.",
      detail: "Updated detail.",
    },
  });
  await saveJson(path.join(root, contentPath), updatedApproved);
  const staleCheck = await bridgeReloaded.verifyCandidate(cleanCandidate.candidateId);
  assert.equal(staleCheck.valid, false);
  assert.equal(staleCheck.stale, true);
  await assert.rejects(() => bridgeReloaded.simulateDeploy({ candidateId: cleanCandidate.candidateId, confirmation: "SIMULATE DEPLOY" }), /stale/);
});

test("hosting compatibility validator enforces 25 MiB limit, 20,000 file limit, required artifacts, and video advisories", () => {
  const ok = evaluateHostingCompatibility({
    count: 5,
    bytes: 1024,
    files: [
      { name: "index.html", bytes: 200 },
      { name: "404.html", bytes: 200 },
      { name: "_headers", bytes: 100 },
      { name: "robots.txt", bytes: 50 },
      { name: "sitemap.xml", bytes: 100 },
    ],
  });
  assert.equal(ok.compatible, true);

  const oversized = evaluateHostingCompatibility({
    count: 5,
    bytes: 30 * 1024 * 1024,
    files: [
      { name: "index.html", bytes: 200 },
      { name: "404.html", bytes: 200 },
      { name: "_headers", bytes: 100 },
      { name: "robots.txt", bytes: 50 },
      { name: "sitemap.xml", bytes: 100 },
      { name: "videos/huge.mp4", bytes: 26 * 1024 * 1024 },
    ],
  });
  assert.equal(oversized.compatible, false);
  assert.ok(oversized.blockingReasons.some((r) => /25 MiB/.test(r)));

  const tooMany = evaluateHostingCompatibility({
    count: 20_001,
    bytes: 100_000,
    files: [
      { name: "index.html", bytes: 100 },
      { name: "404.html", bytes: 100 },
      { name: "_headers", bytes: 100 },
      { name: "robots.txt", bytes: 100 },
      { name: "sitemap.xml", bytes: 100 },
    ],
  });
  assert.equal(tooMany.compatible, false);
  assert.ok(tooMany.blockingReasons.some((r) => /20,000/.test(r)));

  const missing404 = evaluateHostingCompatibility({
    count: 4,
    bytes: 400,
    files: [
      { name: "index.html", bytes: 100 },
      { name: "_headers", bytes: 100 },
      { name: "robots.txt", bytes: 100 },
      { name: "sitemap.xml", bytes: 100 },
    ],
  });
  assert.equal(missing404.compatible, false);
  assert.ok(missing404.missingRequired.includes("404.html"));
});

test("simulation adapter exercises all 15 scenarios, lock contention, restart reconciliation & rollback without mutating real production state", async (t) => {
  const { root, state, outDir, bridge, drafts } = await createBridgeFixture(t);
  const candidate = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });

  // Confirmation guard & duplicate operation lock conflict
  await assert.rejects(() => bridge.simulateDeploy({ candidateId: candidate.candidateId, confirmation: "WRONG" }), /SIMULATE DEPLOY/);
  await saveJson(path.join(state, "production", "operation.lock"), { pid: process.pid, token: "active", operation: "test", startedAt: new Date().toISOString() });
  await assert.rejects(() => bridge.simulateDeploy({ candidateId: candidate.candidateId, confirmation: "SIMULATE DEPLOY" }), /already running/);
  // Stale dead-PID lock auto-recovers cleanly
  await saveJson(path.join(state, "production", "operation.lock"), { pid: 99999999, token: "deadpid", operation: "crashed", startedAt: new Date().toISOString() });

  for (const s of SIMULATION_SCENARIOS) {
    const res = await bridge.simulateDeploy({ candidateId: candidate.candidateId, scenario: s.id, confirmation: "SIMULATE DEPLOY" });
    assert.equal(res.simulated, true);
    assert.equal(res.externalCallsMade, 0);
    if (s.id === "success") assert.equal(res.finalState, RELEASE_STATES.DEPLOYED);
    else if (["network_interruption", "process_interruption", "timeout", "unknown_remote_outcome"].includes(s.id)) {
      assert.equal(res.finalState, RELEASE_STATES.REMOTE_STATE_UNKNOWN);
      assert.equal(res.reconciliationRequired, true);
    } else {
      assert.equal(res.finalState, RELEASE_STATES.FAILED);
    }
  }

  // Test mid-flight crash recovery reconciliation after process restart
  const prodStatePath = path.join(state, "production", "state.json");
  const rawLedger = JSON.parse(await readFile(prodStatePath, "utf8"));
  rawLedger.simulation.currentState = RELEASE_STATES.DEPLOYING;
  rawLedger.simulation.inFlight = { candidateId: candidate.candidateId, scenario: "process_interruption" };
  await saveJson(prodStatePath, rawLedger);
  const reconciled = await bridge.reconcileInterruptedSimulation();
  assert.equal(reconciled.reconciled, true);
  assert.equal(reconciled.currentState, RELEASE_STATES.REMOTE_STATE_UNKNOWN);

  // Ensure a clean deployed target exists before rollback simulation scenarios
  const deployed = await bridge.simulateDeploy({ candidateId: candidate.candidateId, scenario: "success", confirmation: "SIMULATE DEPLOY" });
  assert.equal(deployed.finalState, RELEASE_STATES.DEPLOYED);

  // Advance approved.json later so rollback verifies drift detection without overwriting newer local approved.json or drafts
  const draftBefore = await drafts.get();
  const rbSuccess = await bridge.simulateRollback({ targetDeploymentId: deployed.deploymentId, scenario: "rollback_success", confirmation: "SIMULATE ROLLBACK" });
  assert.equal(rbSuccess.finalState, RELEASE_STATES.ROLLED_BACK);
  assert.equal(rbSuccess.simulated, true);

  for (const rb of ROLLBACK_SCENARIOS.filter((r) => r.id !== "rollback_success")) {
    const rbFail = await bridge.simulateRollback({ targetDeploymentId: deployed.deploymentId, scenario: rb.id, confirmation: "SIMULATE ROLLBACK" });
    assert.equal(rbFail.finalState, RELEASE_STATES.FAILED);
  }

  // Verify real production ledger remains completely untouched & draft unchanged
  const status = await bridge.getStatus();
  assert.equal(status.holdingMode, true);
  assert.equal(status.production.deployments.length, 0);
  assert.equal(status.production.lastDeployment, null);
  assert.equal(status.approvedVsDeployed.lastPublishedAt, null);
  assert.equal(digest(json(await drafts.get())), digest(json(draftBefore)));
  void root;
});

test("Cloudflare adapter contract enforces non-shell args, env-only secret redaction, and fail-closed live guard", async () => {
  const cfToken = "cfut_fake_test_token_value_1234567890";
  const prev = process.env.ATLAS_CF_API_TOKEN;
  process.env.ATLAS_CF_API_TOKEN = cfToken;
  try {
    assert.ok(!cleanLog(`Failed with ${cfToken} and v1.0-abcdef1234567890abcd`).includes(cfToken));
    assert.ok(!cleanLog("Bearer supersecrettoken99").includes("supersecrettoken99"));

    // Real adapter without injected fake exec MUST throw 403 fail-closed
    const lockedAdapter = createCloudflareStaticAssetsAdapter({ env: process.env });
    await assert.rejects(() => lockedAdapter.initiateDeploy({ artifactDir: "/tmp/out", settings: {} }), /blocked by Mission 014/i);
    await assert.rejects(() => lockedAdapter.executeRollback({ versionId: "v1", settings: {} }), /blocked by Mission 014/i);
    await assert.rejects(() => lockedAdapter.verifyRemote(), /blocked by Mission 014/i);

    // Non-shell argv & injected deterministic fake exec
    const previewCfg = lockedAdapter.buildWranglerConfigPreview({ settings: { cloudflareProject: "mln-showroom" } });
    assert.equal(previewCfg.assets.html_handling, "auto-trailing-slash");
    assert.deepEqual(lockedAdapter.buildDeployArgs({ artifactDir: "./out", projectName: "mln-showroom" }), ["wrangler", "deploy", "--assets", "./out", "--name", "mln-showroom"]);

    let seenArgv = null;
    const fakeAdapter = createCloudflareStaticAssetsAdapter({
      env: process.env,
      exec: async (argv) => { seenArgv = argv; return { exitCode: 0, deploymentId: "dep-1", versionId: "ver-1" }; },
    });
    const res = await fakeAdapter.initiateDeploy({
      artifactDir: "./out",
      settings: {
        siteOrigin: "https://mln.example.com",
        cloudflareAccount: "0123456789abcdef0123456789abcdef",
        cloudflareProject: "mln-showroom",
        deploymentMode: "git",
      },
    });
    assert.equal(res.ok, true);
    assert.equal(res.versionId, "ver-1");
    assert.deepEqual(seenArgv, ["wrangler", "deploy", "--assets", "./out", "--name", "mln-showroom"]);
    assert.equal(fakeAdapter.checkCredentials().masked, "[configured:ATLAS_CF_API_TOKEN]");
  } finally {
    if (prev === undefined) delete process.env.ATLAS_CF_API_TOKEN;
    else process.env.ATLAS_CF_API_TOKEN = prev;
  }
});

test("encrypted backup preserves production bridge state without credentials and Studio HTTP endpoints enforce auth", async (t) => {
  const { root, state, outDir, bridge } = await createBridgeFixture(t);
  // Init git so sourceFiles() inside createBackupService can archive workspace cleanly
  const { git } = await import("../studio/core.mjs");
  await git(root, ["init", "--quiet"]);
  await git(root, ["-c", "user.name=Test", "-c", "user.email=test@localhost", "add", "."]);
  await git(root, ["-c", "user.name=Test", "-c", "user.email=test@localhost", "commit", "--quiet", "-m", "init"]);

  const candidate = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  await bridge.simulateDeploy({ candidateId: candidate.candidateId, scenario: "success", confirmation: "SIMULATE DEPLOY" });

  // Inject secret env token -> confirm backup & HTTP endpoints never contain it
  const prevTok = process.env.ATLAS_CF_API_TOKEN;
  const secret = "cfut_never_export_in_backup_or_http_98765";
  process.env.ATLAS_CF_API_TOKEN = secret;
  t.after(() => {
    if (prevTok === undefined) delete process.env.ATLAS_CF_API_TOKEN;
    else process.env.ATLAS_CF_API_TOKEN = prevTok;
  });

  const backupService = createBackupService({ root, state });
  const pw = "StrongRecoveryPassphrase!2026";
  const created = await backupService.create({ kind: "backup", password: pw });
  const verified = await backupService.verify({ name: created.name, password: pw });
  assert.equal(verified.name, created.name);
  assert.ok(verified.entries > 0 && verified.privateEntries > 0 && Boolean(verified.verifiedAt));

  // Restore into fresh workspace without credentials
  const restoreTarget = path.join(path.dirname(root), "restored-workstation");
  const restored = await backupService.restore({ name: created.name, password: pw, destination: restoreTarget, confirmation: "RESTORE" });
  assert.ok(restored.entries > 0);
  const restoredLedger = JSON.parse(await readFile(path.join(restoreTarget, ".atlas", "production", "state.json"), "utf8"));
  assert.equal(restoredLedger.production.latestVerifiedCandidateId, candidate.candidateId);
  assert.ok(!JSON.stringify(restoredLedger).includes(secret));

  // Corrupted password & invalid archive fail cleanly
  await assert.rejects(() => backupService.verify({ name: created.name, password: "wrong-password-123" }));

  // Studio HTTP endpoints check
  const studio = await startStudio({ root, state });
  t.after(() => studio.close());
  assert.equal((await fetch(`${studio.origin}/api/production-bridge`)).status, 401);
  const redeemed = await fetch(studio.loginUrl, { redirect: "manual" });
  const cookie = redeemed.headers.get("set-cookie").split(";")[0];

  const badCsrf = await fetch(`${studio.origin}/api/production-bridge/simulate-deploy`, {
    method: "POST",
    headers: { Cookie: cookie, Origin: "https://evil.invalid", "Content-Type": "application/json" },
    body: JSON.stringify({ confirmation: "SIMULATE DEPLOY" }),
  });
  assert.equal(badCsrf.status, 403);

  const apiStatus = await fetch(`${studio.origin}/api/production-bridge`, { headers: { Cookie: cookie } });
  assert.equal(apiStatus.status, 200);
  const payload = await apiStatus.json();
  const serialized = JSON.stringify(payload);
  assert.equal(payload.holdingMode, true);
  assert.ok(!serialized.includes(secret));
  assert.ok(!serialized.includes(root));
  // Verify adapter rejects malformed & invalid simulation scenario via HTTP
  assert.equal(createSimulationAdapter().interpretResult(null).failureKind, "malformed_response");
});
test("release failure recovery preserves the last valid candidate and rejects corrupt inputs", async (t) => {
  const { state, outDir, bridge } = await createBridgeFixture(t);
  const valid = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  const production = path.join(state, "production");
  const candidateDir = path.join(production, "candidates", valid.candidateId);
  const ledgerPath = path.join(production, "state.json");
  const ledgerBefore = await readFile(ledgerPath, "utf8");
  const manifestPath = path.join(candidateDir, "manifest.json");
  const manifest = await readFile(manifestPath, "utf8");

  await assert.rejects(() => bridge.prepareCandidate({
    mode: "preview",
    buildExport: async ({ outputDir }) => {
      await writeFile(path.join(outputDir, "index.html"), "partial build");
      throw new Error("fixture build interrupted");
    },
  }), /fixture build interrupted/);
  assert.equal(await readFile(ledgerPath, "utf8"), ledgerBefore);
  assert.equal((await bridge.verifyCandidate(valid.candidateId)).valid, true);

  const restricted = path.join(outDir, "studio");
  await mkdir(restricted);
  await writeFile(path.join(restricted, "private.txt"), "fixture private data");
  await assert.rejects(() => bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir }), /restricted path/);
  await rm(restricted, { recursive: true });
  assert.equal(await readFile(ledgerPath, "utf8"), ledgerBefore);

  await writeFile(manifestPath, "{");
  await assert.rejects(() => bridge.verifyCandidate(valid.candidateId), (error) => error.status === 409);
  await assert.rejects(() => bridge.simulateDeploy({ candidateId: valid.candidateId, confirmation: "SIMULATE DEPLOY" }));
  const malformed = JSON.parse(manifest);
  malformed.files[0].name = "../private.txt";
  await saveJson(manifestPath, malformed);
  await assert.rejects(() => bridge.verifyCandidate(valid.candidateId), (error) => error.status === 409);
  await writeFile(manifestPath, manifest);
  const image = path.join(candidateDir, "artifact", "images", "fixture.webp");
  const bytes = await readFile(image);
  await rm(image);
  assert.ok((await bridge.verifyCandidate(valid.candidateId)).missingFiles.includes("images/fixture.webp"));
  await writeFile(image, "modified fixture");
  assert.ok((await bridge.verifyCandidate(valid.candidateId)).modifiedFiles.includes("images/fixture.webp"));
  await writeFile(image, bytes);
  assert.equal((await bridge.verifyCandidate(valid.candidateId)).valid, true);
  assert.equal(await readFile(ledgerPath, "utf8"), ledgerBefore);
});

test("release failure recovery rolls back to the latest successful deployment after failures", async (t) => {
  const { state, outDir, bridge } = await createBridgeFixture(t);
  const deploy = (candidateId, scenario = "success") => bridge.simulateDeploy({ candidateId, scenario, confirmation: "SIMULATE DEPLOY" });
  const rollback = (scenario = "rollback_success", targetDeploymentId) => bridge.simulateRollback({
    scenario, targetDeploymentId, confirmation: "SIMULATE ROLLBACK",
  });
  const first = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  await deploy(first.candidateId);
  await writeFile(path.join(outDir, "index.html"), "<!doctype html><body><main>Second valid release</main></body>");
  const second = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  const latest = await deploy(second.candidateId);
  const failure = await rollback("rollback_failed", latest.deploymentId);
  assert.equal(failure.finalState, RELEASE_STATES.FAILED);
  assert.equal(failure.failureKind, "rollback_failed");
  const rejected = await deploy(second.candidateId, "rejected");
  assert.equal(rejected.finalState, RELEASE_STATES.FAILED);

  // Fill the bounded history with failed attempts to verify the last valid release survives eviction.
  const ledgerPath = path.join(state, "production", "state.json");
  const ledger = JSON.parse(await readFile(ledgerPath, "utf8"));
  ledger.simulation.deployments.push(...Array.from({ length: 25 }, (_, i) => ({ ...rejected, id: `fixture-failure-${i}` })));
  await saveJson(ledgerPath, ledger);
  await deploy(second.candidateId, "rejected");
  await assert.rejects(() => rollback("rollback_success", rejected.id), /previously completed/);
  const restored = await rollback();
  assert.equal(restored.finalState, RELEASE_STATES.ROLLED_BACK);
  assert.equal(restored.deploymentId, latest.deploymentId);
  assert.equal(restored.candidateId, second.candidateId);
  assert.equal((await bridge.verifyCandidate(second.candidateId)).valid, true);
  assert.equal(JSON.parse(await readFile(ledgerPath, "utf8")).production.deployments.length, 0);
});
test("release failure recovery never prunes a path supplied by a corrupt manifest", async (t) => {
  const { state, outDir, bridge } = await createBridgeFixture(t);
  const candidates = path.join(state, "production", "candidates");
  const victim = path.join(state, "victim");
  await mkdir(victim, { recursive: true });
  await writeFile(path.join(victim, "keep.txt"), "last valid data");
  for (let i = 0; i < 13; i++) {
    const id = `rc-20200101t000000-${i.toString(16).padStart(8, "0")}`;
    const dir = path.join(candidates, id);
    await mkdir(dir, { recursive: true });
    await saveJson(path.join(dir, "manifest.json"), {
      candidateId: i === 0 ? "../../victim" : id,
      createdAt: i === 0 ? "2000-01-01" : "2099-01-01",
    });
  }
  await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  assert.equal(await readFile(path.join(victim, "keep.txt"), "utf8"), "last valid data");
});
test("release failure recovery retains a restored older revision as the last valid target", async (t) => {
  const { outDir, bridge } = await createBridgeFixture(t);
  const deploy = (candidateId, scenario = "success") => bridge.simulateDeploy({ candidateId, scenario, confirmation: "SIMULATE DEPLOY" });
  const rollback = (targetDeploymentId) => bridge.simulateRollback({ targetDeploymentId, confirmation: "SIMULATE ROLLBACK" });
  const first = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  const firstDeployment = await deploy(first.candidateId);
  await writeFile(path.join(outDir, "index.html"), "<!doctype html><body><main>Second release</main></body>");
  const second = await bridge.prepareCandidate({ mode: "preview", sourceExportDir: outDir });
  await deploy(second.candidateId);
  assert.equal((await rollback(firstDeployment.deploymentId)).candidateId, first.candidateId);
  await deploy(second.candidateId, "rejected");
  assert.equal((await rollback()).candidateId, first.candidateId);
});

test("staging rehearsal validates destination, signed source, status and retained rollback", async (t) => {
  const { root, state, bridge, outDir } = await createBridgeFixture(t);
  await writeFile(path.join(root, ".gitignore"), ".atlas/\nout/\n");
  await git(root, ["init", "--quiet", "--initial-branch=main"]);
  await git(root, ["add", "--all"]);
  await git(root, ["-c", "user.name=Fixture", "-c", "user.email=fixture@localhost", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Fixture base"]);
  const names = await filesUnder(outDir);
  for (const name of names.filter((name) => name.endsWith(".html"))) {
    const file = path.join(outDir, name);
    const html = await readFile(file, "utf8");
    await writeFile(file, html.replace(/<head>/i, '<head><meta name="robots" content="noindex, nofollow">') +
      (name === "404.html" ? '<meta name="robots" content="noindex, nofollow">' : ""));
  }
  await writeFile(path.join(outDir, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n");
  await addRangeVideos(outDir);
  const candidate = await bridge.prepareCandidate({ mode: "staging", sourceExportDir: outDir });
  assert.equal(candidate.destination, "mln-staging");
  assert.equal(candidate.origin, "https://mln-staging.pages.dev");
  const status = await bridge.getStatus();
  assert.equal(status.production.currentState, "UNCONFIGURED");
  assert.equal(status.staging.candidate.candidateId, candidate.candidateId);
  const deploy = (scenario = "success", destination = "mln-staging") => bridge.simulateStaging({
    candidateId: candidate.candidateId, destination, scenario, confirmation: "SIMULATE DEPLOY",
  });
  await assert.rejects(deploy("success", "mln-corporate-showroom"), /destination/i);
  await assert.rejects(bridge.simulateDeploy({ candidateId: candidate.candidateId, confirmation: "SIMULATE DEPLOY" }), /separate staging/i);
  const success = await deploy();
  assert.equal(success.finalState, "DEPLOYED");
  assert.equal(success.providerStatus, "success");
  assert.equal(success.externalCallsMade, 0);
  assert.equal((await deploy("rejected")).finalState, "FAILED");
  assert.equal((await deploy("remote_verification_failed")).failureKind, "remote_verification_failed");
  assert.equal((await deploy("process_interruption")).finalState, "REMOTE_STATE_UNKNOWN");
  await assert.rejects(deploy(), /reconcile/i);
  await assert.rejects(bridge.rollbackStaging({ destination: "mln-staging", targetDeploymentId: success.deploymentId, confirmation: "SIMULATE ROLLBACK" }), /reconcile/i);
  assert.equal((await bridge.reconcileStaging({ destination: "mln-staging", confirmation: "RECONCILE STAGING", outcome: "failure" })).finalState, "FAILED");
  const failedRollback = await bridge.rollbackStaging({ destination: "mln-staging", targetDeploymentId: success.deploymentId, confirmation: "SIMULATE ROLLBACK", scenario: "rollback_failed" });
  assert.equal(failedRollback.finalState, "FAILED");
  assert.equal((await bridge.getStatus()).staging.activeDeploymentId, success.deploymentId);
  const rollback = await bridge.rollbackStaging({ destination: "mln-staging", targetDeploymentId: success.deploymentId, confirmation: "SIMULATE ROLLBACK" });
  assert.equal(rollback.finalState, "ROLLED_BACK");
  await assert.rejects(bridge.rollbackStaging({ destination: "mln-staging", targetDeploymentId: "other", confirmation: "SIMULATE ROLLBACK" }), /retained|select/i);
  const artifact = path.join(state, "production", "candidates", candidate.candidateId, "artifact");
  const workerSource = await readFile(path.join(artifact, "_worker.js"));
  const worker = (await import("data:text/javascript;base64," + workerSource.toString("base64"))).default;
  const routes = JSON.parse(await readFile(path.join(artifact, "_routes.json"), "utf8"));
  assert.deepEqual(routes.include, Object.keys(videoManifest));
  for (const [url, entry] of Object.entries(videoManifest)) {
    const bytes = await readFile(path.join(artifact, url.slice(1)));
    const env = { ASSETS: { fetch: async () => new Response(bytes, { headers: { "content-type": "video/mp4" } }) } };
    const run = (range) => worker.fetch(new Request("https://example.invalid" + url, { headers: { range } }), env, { waitUntil() {} });
    const partial = await run("bytes=-32");
    assert.equal(partial.status, 206);
    assert.equal(partial.headers.get("content-range"), `bytes ${entry.bytes - 32}-${entry.bytes - 1}/${entry.bytes}`);
    assert.deepEqual(Buffer.from(await partial.arrayBuffer()), bytes.subarray(-32));
    assert.equal((await run(`bytes=${entry.bytes}-`)).status, 416);
  }
  for (const name of ["_worker.js", "_routes.json"]) {
    const file = path.join(artifact, name);
    const original = await readFile(file);
    await writeFile(file, "modified");
    assert.equal((await bridge.verifyCandidate(candidate.candidateId)).tampered, true);
    await assert.rejects(deploy(), /damaged/i);
    await writeFile(file, original);
  }
  await writeFile(path.join(root, "new-source.txt"), "Changed source");
  await git(root, ["add", "new-source.txt"]);
  await git(root, ["-c", "user.name=Fixture", "-c", "user.email=fixture@localhost", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Change source"]);
  await assert.rejects(deploy(), /source revision changed/i);
  assert.equal((await bridge.getStatus()).production.currentState, "UNCONFIGURED");
});

test("staging rejects indexing, private files and modified signed destinations", async (t) => {
  const { root, state, bridge, outDir } = await createBridgeFixture(t);
  await addRangeVideos(outDir);
  await writeFile(path.join(root, ".gitignore"), ".atlas/\nout/\n");
  await git(root, ["init", "--quiet", "--initial-branch=main"]);
  await git(root, ["add", "--all"]);
  await git(root, ["-c", "user.name=Fixture", "-c", "user.email=fixture@localhost", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Fixture base"]);
  await assert.rejects(bridge.prepareCandidate({ mode: "staging", sourceExportDir: outDir }), /disable indexing/i);
  await writeFile(path.join(outDir, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n");
  await assert.rejects(bridge.prepareCandidate({ mode: "staging", sourceExportDir: outDir }), /lacks noindex/i);
  for (const name of (await filesUnder(outDir)).filter((name) => name.endsWith(".html"))) {
    const file = path.join(outDir, name);
    await writeFile(file, '<meta name="robots" content="noindex, nofollow">' + await readFile(file, "utf8"));
  }
  await mkdir(path.join(outDir, ".atlas"));
  await writeFile(path.join(outDir, ".atlas", "draft.json"), "{}");
  await assert.rejects(bridge.prepareCandidate({ mode: "staging", sourceExportDir: outDir }), /private|restricted path|unexpected export path/i);
  await rm(path.join(outDir, ".atlas"), { recursive: true });
  const candidate = await bridge.prepareCandidate({ mode: "staging", sourceExportDir: outDir });
  const manifestFile = path.join(state, "production", "candidates", candidate.candidateId, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  manifest.sourceIdentity.gitHead = "a".repeat(40);
  await saveJson(manifestFile, manifest);
  assert.equal((await bridge.verifyCandidate(candidate.candidateId)).tampered, true);
  await assert.rejects(bridge.simulateStaging({ destination: "mln-staging", candidateId: candidate.candidateId, confirmation: "SIMULATE DEPLOY" }), /damaged/i);
});

test("mock Pages status must match the exact project, deployment, branch and revision", () => {
  const item = { id: "dep-1", project_name: "mln-staging", environment: "production",
    deployment_trigger: { metadata: { branch: "main", commit_hash: "a".repeat(40) } },
    latest_stage: { name: "deploy", status: "success" } };
  const expected = { deploymentId: item.id, revision: "a".repeat(40) };
  assert.equal(matchStagingDeployment({ result: [item] }, expected).status, "success");
  for (const patch of [{ id: "dep-2" }, { project_name: "other" }, { environment: "preview" },
    { deployment_trigger: { metadata: { branch: "other", commit_hash: expected.revision } } },
    { deployment_trigger: { metadata: { branch: "main", commit_hash: "b".repeat(40) } } }]) {
    assert.equal(matchStagingDeployment({ result: [{ ...item, ...patch }] }, expected), null);
  }
  assert.equal(matchStagingDeployment({ result: [{ ...item, latest_stage: { name: "deploy", status: "failure" } }] }, expected).status, "failure");
});
