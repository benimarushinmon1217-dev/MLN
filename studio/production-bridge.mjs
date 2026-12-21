import { copyFile, mkdir, open, readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  AtlasError, buildEnv, cleanLog, contentPath, digest, filesUnder, git, json, npm, readJson, regularFile, saveJson, shaPattern, time, token,
} from "./core.mjs";
import { summarizeChanges } from "./drafts.mjs";
import { assertStagingDestination, assertStagingExport, matchStagingDeployment, STAGING_PAGES } from "./staging-pages.mjs";
import { assertCommittedInputs } from "../scripts/check-staging-inputs.mjs";
import { assertPagesRangePackage, writePagesRangePackage } from "../scripts/package-pages-range.mjs";
import { planPublicFiles } from "../scripts/public-files.mjs";
import { assertContent, assertExport, inspectExport } from "./health.mjs";
import { validateContent } from "../src/content/schema.mjs";
import { stageInstalledDependencies } from "./publishing.mjs";
import {
  createCloudflarePagesAdapter, createCloudflareStaticAssetsAdapter, createSimulationAdapter, evaluateHostingCompatibility, ROLLBACK_SCENARIOS, SIMULATION_SCENARIOS,
} from "./deployment-adapters.mjs";
import {
  assertRegularDirectory, getWorkstationKeyStatus, rotateWorkstationKey, signCandidate, verifyAttestation,
} from "./attestation.mjs";

export const RELEASE_STATES = Object.freeze({
  UNCONFIGURED: "UNCONFIGURED",
  LOCAL_READY: "LOCAL_READY",
  CANDIDATE_PREPARED: "CANDIDATE_PREPARED",
  CANDIDATE_VERIFIED: "CANDIDATE_VERIFIED",
  AWAITING_AUTHORIZATION: "AWAITING_AUTHORIZATION",
  DEPLOYING: "DEPLOYING",
  VERIFYING_REMOTE: "VERIFYING_REMOTE",
  DEPLOYED: "DEPLOYED",
  FAILED: "FAILED",
  REMOTE_STATE_UNKNOWN: "REMOTE_STATE_UNKNOWN",
  ROLLED_BACK: "ROLLED_BACK",
});

export const ALLOWED_TRANSITIONS = Object.freeze({
  [RELEASE_STATES.UNCONFIGURED]: new Set([RELEASE_STATES.LOCAL_READY, RELEASE_STATES.CANDIDATE_PREPARED]),
  [RELEASE_STATES.LOCAL_READY]: new Set([RELEASE_STATES.CANDIDATE_PREPARED]),
  [RELEASE_STATES.CANDIDATE_PREPARED]: new Set([RELEASE_STATES.CANDIDATE_VERIFIED, RELEASE_STATES.FAILED]),
  [RELEASE_STATES.CANDIDATE_VERIFIED]: new Set([RELEASE_STATES.AWAITING_AUTHORIZATION, RELEASE_STATES.CANDIDATE_PREPARED, RELEASE_STATES.FAILED]),
  [RELEASE_STATES.AWAITING_AUTHORIZATION]: new Set([RELEASE_STATES.DEPLOYING, RELEASE_STATES.FAILED, RELEASE_STATES.CANDIDATE_VERIFIED]),
  [RELEASE_STATES.DEPLOYING]: new Set([RELEASE_STATES.VERIFYING_REMOTE, RELEASE_STATES.FAILED, RELEASE_STATES.REMOTE_STATE_UNKNOWN]),
  [RELEASE_STATES.VERIFYING_REMOTE]: new Set([RELEASE_STATES.DEPLOYED, RELEASE_STATES.FAILED, RELEASE_STATES.REMOTE_STATE_UNKNOWN]),
  [RELEASE_STATES.DEPLOYED]: new Set([RELEASE_STATES.CANDIDATE_PREPARED, RELEASE_STATES.ROLLED_BACK, RELEASE_STATES.DEPLOYING, RELEASE_STATES.AWAITING_AUTHORIZATION, RELEASE_STATES.FAILED]),
  [RELEASE_STATES.FAILED]: new Set([RELEASE_STATES.LOCAL_READY, RELEASE_STATES.CANDIDATE_PREPARED, RELEASE_STATES.CANDIDATE_VERIFIED, RELEASE_STATES.AWAITING_AUTHORIZATION]),
  [RELEASE_STATES.REMOTE_STATE_UNKNOWN]: new Set([RELEASE_STATES.DEPLOYED, RELEASE_STATES.FAILED, RELEASE_STATES.ROLLED_BACK, RELEASE_STATES.CANDIDATE_PREPARED]),
  [RELEASE_STATES.ROLLED_BACK]: new Set([RELEASE_STATES.CANDIDATE_PREPARED, RELEASE_STATES.CANDIDATE_VERIFIED, RELEASE_STATES.AWAITING_AUTHORIZATION, RELEASE_STATES.FAILED]),
});

export function assertTransition(fromState, toState) {
  const allowed = ALLOWED_TRANSITIONS[fromState];
  if (!allowed || !allowed.has(toState)) {
    throw new AtlasError(`Illegal release state transition from "${fromState}" to "${toState}".`, 409);
  }
  return toState;
}

const MAX_RETAINED_CANDIDATES = 12;
const CANDIDATE_ID_PATTERN = /^rc-\d{8}t\d{6}-[a-f0-9]{8}$/i;
const SENSITIVE_EXPORT = /(?:^|\/)(?:\.(?:env|atlas|git)|studio|backups|draft-checkpoints|trash|secrets?)(?:\/|$)/i;

function fileSha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function isSuccessfulSimulation(entry) {
  return [RELEASE_STATES.DEPLOYED, RELEASE_STATES.ROLLED_BACK].includes(entry?.finalState) && !entry.failureKind && Boolean(entry.versionId);
}

function recordSimulation(history, entry) {
  const entries = [...(history ?? []), entry];
  const recent = entries.slice(-25);
  const lastValid = entries.findLast(isSuccessfulSimulation);
  return lastValid && !recent.includes(lastValid) ? [lastValid, ...recent.slice(-24)] : recent;
}

function recordStaging(history, entry) {
  const retained = recordSimulation(history, entry);
  const lastDeployment = [...(history ?? []), entry].findLast((item) => item.finalState === RELEASE_STATES.DEPLOYED);
  if (lastDeployment && !retained.includes(lastDeployment)) retained.unshift(lastDeployment);
  return retained;
}

function defaultLedger() {
  return {
    schemaVersion: 1,
    staging: { currentState: RELEASE_STATES.LOCAL_READY, activeCandidateId: null, activeDeploymentId: null, lastDeployment: null, inFlight: null, deployments: [], updatedAt: null },
    production: {
      currentState: RELEASE_STATES.UNCONFIGURED,
      activeCandidateId: null,
      latestVerifiedCandidateId: null,
      lastDeployment: null,
      deployments: [],
      updatedAt: null,
    },
    simulation: {
      currentState: RELEASE_STATES.LOCAL_READY,
      activeCandidateId: null,
      lastDeployment: null,
      inFlight: null,
      deployments: [],
      updatedAt: null,
    },
  };
}

async function acquireOperationLock(prodDir, operation) {
  await mkdir(prodDir, { recursive: true, mode: 0o700 });
  const lockFile = path.join(prodDir, "operation.lock");
  const owner = { pid: process.pid, token: token().slice(0, 16), operation, startedAt: time() };
  for (let attempt = 0; attempt < 2; attempt++) {
    let handle;
    try {
      handle = await open(lockFile, "wx", 0o600);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const existing = await readJson(lockFile, null).catch(() => null);
      if (!existing || !Number.isSafeInteger(existing.pid) || existing.pid <= 0) {
        throw new AtlasError("Production bridge operation lock needs inspection.", 409);
      }
      try {
        process.kill(existing.pid, 0);
      } catch (probe) {
        if (probe.code !== "ESRCH") throw probe;
        const again = await readJson(lockFile, null).catch(() => null);
        if (again?.token === existing.token) await rm(lockFile, { force: true });
        continue;
      }
      throw new AtlasError(`Another release bridge operation (${existing.operation}) is already running.`, 409);
    }
    try {
      await handle.writeFile(json(owner));
      await handle.sync();
    } finally {
      await handle.close();
    }
    return async () => {
      const current = await readJson(lockFile, null).catch(() => null);
      if (current?.token === owner.token) await rm(lockFile, { force: true });
    };
  }
  throw new AtlasError("Could not acquire release bridge operation lock.", 409);
}

async function copyExportDirectory(sourceDir, destinationDir) {
  const names = await filesUnder(sourceDir);
  if (!names.length) throw new AtlasError("Static export directory is empty.", 422);
  await mkdir(destinationDir, { recursive: true });
  for (const name of names) {
    if (SENSITIVE_EXPORT.test(name)) {
      throw new AtlasError(`Refusing to include restricted path "${name}" in release candidate.`, 422);
    }
    const srcFile = await regularFile(sourceDir, name);
    const dstFile = path.join(destinationDir, ...name.split("/"));
    await mkdir(path.dirname(dstFile), { recursive: true });
    await copyFile(srcFile, dstFile);
  }
  return names;
}

async function readSourceIdentity(root) {
  try {
    const head = (await git(root, ["rev-parse", "HEAD"])).stdout.trim();
    const branch = (await git(root, ["rev-parse", "--abbrev-ref", "HEAD"])).stdout.trim();
    const statusText = (await git(root, ["status", "--short", "--untracked-files=normal"])).stdout.trim();
    const lines = statusText ? statusText.split("\n").filter(Boolean) : [];
    return {
      hasGit: shaPattern.test(head),
      gitHead: shaPattern.test(head) ? head : null,
      gitBranch: branch || null,
      dirtyTree: lines.length > 0,
      uncommittedChangesCount: lines.length,
    };
  } catch {
    return { hasGit: false, gitHead: null, gitBranch: null, dirtyTree: null, uncommittedChangesCount: null };
  }
}

export function createProductionBridge({ root, state, drafts, config, media, adapter: customCloudflareAdapter, adapterTarget } = {}) {
  const prodDir = path.join(state, "production");
  const stateFile = path.join(prodDir, "state.json");
  const candidatesDir = path.join(prodDir, "candidates");
  const simAdapter = createSimulationAdapter();
  const pagesAdapter = createCloudflarePagesAdapter();
  const cfAdapter = customCloudflareAdapter
    ?? (adapterTarget === "cloudflare-pages" ? pagesAdapter : createCloudflareStaticAssetsAdapter());

  async function readLedger() {
    let raw;
    try {
      raw = await readJson(stateFile, null);
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new AtlasError("Production bridge state ledger is corrupt or truncated; restore from backup or inspect .atlas/production/state.json.", 409);
      }
      throw error;
    }
    if (!raw) return defaultLedger();
    if (typeof raw !== "object" || Array.isArray(raw)) {
      throw new AtlasError("Production bridge state ledger has an invalid structure.", 409);
    }
    return {
      schemaVersion: 1,
      staging: { ...defaultLedger().staging, ...(raw.staging || {}) },
      production: { ...defaultLedger().production, ...(raw.production || {}) },
      simulation: { ...defaultLedger().simulation, ...(raw.simulation || {}) },
    };
  }

  async function saveLedger(ledger) {
    await saveJson(stateFile, ledger);
    return ledger;
  }

  async function listCandidates() {
    const dirs = await readdir(candidatesDir, { withFileTypes: true }).catch((e) => (e.code === "ENOENT" ? [] : Promise.reject(e)));
    const manifests = [];
    for (const entry of dirs) {
      if (!entry.isDirectory() || !CANDIDATE_ID_PATTERN.test(entry.name)) continue;
      const directory = path.join(candidatesDir, entry.name);
      const manifest = await (async () => {
        await assertRegularDirectory(candidatesDir, directory, "candidate directory");
        return readJson(await regularFile(directory, "manifest.json"));
      })().catch(() => null);
      if (manifest?.candidateId === entry.name) manifests.push(manifest);
    }
    return manifests.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  function sanitizeManifest(manifest, currentApprovedDigest = null) {
    if (!manifest) return null;
    const stale = Boolean(currentApprovedDigest && manifest.approvedContentDigest !== currentApprovedDigest);
    return {
      candidateId: manifest.candidateId,
      createdAt: manifest.createdAt,
      mode: manifest.mode,
      origin: manifest.origin,
      destination: manifest.destination ?? null,
      approvedContentDigest: manifest.approvedContentDigest,
      stale,
      sourceIdentity: manifest.sourceIdentity,
      health: manifest.health,
      compatibility: manifest.compatibility,
      routeInventory: manifest.routeInventory,
      mediaCount: manifest.mediaCount,
      artifactDigest: manifest.artifactDigest,
      attestation: manifest.attestation ?? null,
      status: manifest.status,
      stages: manifest.stages,
    };
  }

  async function pruneCandidates(ledger) {
    const all = await listCandidates();
    if (all.length <= MAX_RETAINED_CANDIDATES) return;
    const protectedIds = new Set([
      ledger.staging.activeCandidateId,
      ledger.staging.lastDeployment?.candidateId,
      ledger.staging.deployments?.findLast(isSuccessfulSimulation)?.candidateId,
      ...(ledger.staging.deployments ?? []).map((d) => d.candidateId),
      ledger.production.activeCandidateId,
      ledger.production.latestVerifiedCandidateId,
      ledger.simulation.activeCandidateId,
      ledger.simulation.lastDeployment?.candidateId,
      ledger.simulation.deployments?.findLast(isSuccessfulSimulation)?.candidateId,
      ...(ledger.production.deployments ?? []).slice(-3).map((d) => d.candidateId),
      ...(ledger.simulation.deployments ?? []).slice(-3).map((d) => d.candidateId),
    ].filter(Boolean));
    const disposable = all.slice(MAX_RETAINED_CANDIDATES).filter((m) => !protectedIds.has(m.candidateId));
    for (const item of disposable) {
      await rm(path.join(candidatesDir, item.candidateId), { recursive: true, force: true });
    }
  }

  async function runIsolatedBuild(approved, mode, origin, targetOutDir, hooks = {}) {
    const work = path.join(candidatesDir, `_build-${token().slice(0, 12)}`);
    try {
      await mkdir(work, { recursive: true });
      const entries = ["src", "public", "scripts", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "package.json", "package-lock.json"];
      if (mode === "staging") {
        const tracked = (await git(root, ["ls-files", "--cached", "-z", "--", ...entries])).stdout.split("\0").filter(Boolean);
        for (const name of tracked) {
          if (/(?:^|\/)\.(?:env|atlas|git)(?:[.\/]|$)/i.test(name)) throw new AtlasError("Private source file in staging checkout.", 422);
          const source = await regularFile(root, name);
          const target = path.join(work, name);
          await mkdir(path.dirname(target), { recursive: true });
          await copyFile(source, target);
        }
      } else for (const rel of entries) {
        const src = path.join(root, rel);
        const dst = path.join(work, rel);
        await copyRecursiveSafe(src, dst, root, state).catch((e) => {
          if (e.code !== "ENOENT") throw e;
        });
      }
      await saveJson(path.join(work, contentPath), approved);
      if (mode !== "staging") await media?.copyReferencedMedia?.(approved, work);
      await stageInstalledDependencies(root, work, hooks);
      const env = mode === "staging" ? { ...buildEnv("https://example.invalid"), MLN_REVIEW_SAMPLES: "0", MLN_ATLAS_PREVIEW: "0" } : buildEnv(origin, mode === "draft");
      await npm(work, ["run", mode === "release" ? "build:release" : "build:preview"], { ...hooks, env, timeout: 360_000 });
      await copyExportDirectory(path.join(work, "out"), targetOutDir);
    } finally {
      await rm(work, { recursive: true, force: true });
    }
  }

  async function prepareCandidate({ mode, sourceExportDir = null, buildExport = null } = {}, hooks = {}) {
    const releaseLock = await acquireOperationLock(prodDir, "prepare-candidate");
    const stages = [];
    const stagingSource = mode === "staging" ? await readSourceIdentity(root) : null;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15).toLowerCase();
    const candidateId = `rc-${stamp}-${token().slice(0, 8)}`;
    const candDir = path.join(candidatesDir, candidateId);
    const artifactDir = path.join(candDir, "artifact");
    try {
      stages.push({ step: "Preparing approved content", at: time(), status: "done" });
      const [approved, settings, ledger] = await Promise.all([drafts.approved(), config.read(), readLedger()]);
      assertContent(approved);
      const approvedContentDigest = digest(json(approved));
      if (mode === "staging" && (!stagingSource?.hasGit || stagingSource.dirtyTree)) {
        throw new AtlasError("Prepare staging from a clean committed checkout.", 409);
      }
      if (mode === "staging" && !sourceExportDir && !buildExport) {
        const plan = planPublicFiles(root, { MLN_BUILD_MODE: "preview", MLN_REVIEW_SAMPLES: "0", MLN_ATLAS_PREVIEW: "0" }, approved);
        assertCommittedInputs(root, ["src/content/approved.json", "hosting/pages-range/range.mjs", "hosting/pages-range/video-manifest.mjs", "scripts/package-pages-range.mjs", ...[...plan.publish, ...plan.downloads].map((name) => `public/${name}`)]);
      }

      let effectiveMode = mode;
      if (!effectiveMode) {
        effectiveMode = settings.siteOrigin.endsWith(".invalid") ? "preview" : "release";
      }
      if (!["preview", "release", "staging"].includes(effectiveMode)) {
        throw new AtlasError("Candidate build mode must be preview, release or staging.");
      }

      stages.push({ step: "Generating website", at: time(), status: "done" });
      await mkdir(candDir, { recursive: true, mode: 0o700 });
      if (typeof buildExport === "function") {
        await mkdir(artifactDir, { recursive: true });
        await buildExport({ root, approved, mode: effectiveMode, origin: settings.siteOrigin, outputDir: artifactDir });
      } else if (sourceExportDir) {
        await copyExportDirectory(sourceExportDir, artifactDir);
      } else if (effectiveMode === "staging") {
        await runIsolatedBuild(approved, effectiveMode, settings.siteOrigin, artifactDir, hooks);
      } else {
        const existingOut = path.join(root, "out");
        let reused = false;
        try {
          const quick = await inspectExport(existingOut, {
            content: approved,
            origin: effectiveMode === "release" ? settings.siteOrigin : undefined,
            preview: effectiveMode === "preview",
          });
          if (quick.issues.length === 0) {
            await copyExportDirectory(existingOut, artifactDir);
            reused = true;
          }
        } catch { /* rebuild cleanly if out/ missing or stale */ }
        if (!reused) {
          await runIsolatedBuild(approved, effectiveMode, settings.siteOrigin, artifactDir, hooks);
        }
      }

      stages.push({ step: "Verifying public files", at: time(), status: "done" });
      if (effectiveMode === "staging") {
        writePagesRangePackage(artifactDir);
        assertPagesRangePackage(artifactDir);
      }
      const health = effectiveMode === "staging" ? await assertStagingExport(artifactDir, approved) : await assertExport(artifactDir, {
        content: approved,
        origin: effectiveMode === "release" ? settings.siteOrigin : undefined,
        preview: effectiveMode === "preview",
        hash: true,
      });

      stages.push({ step: "Checking hosting compatibility", at: time(), status: "done" });
      const compatibility = evaluateHostingCompatibility(health, effectiveMode === "staging" ? { target: "cloudflare-pages" } : undefined);
      if (!compatibility.compatible) {
        throw new AtlasError(`Hosting compatibility check failed: ${compatibility.blockingReasons.join("; ")}`, 422);
      }

      const routeInventory = (health.files ?? [])
        .map((f) => f.name)
        .filter((n) => n === "index.html" || n.endsWith("/index.html"))
        .map((n) => `/${n.slice(0, -"index.html".length)}`)
        .sort();
      const mediaCount = (health.files ?? []).filter((f) => /^(?:images|videos|media|downloads)\//.test(f.name)).length;
      const artifactDigest = digest(json(health.files));
      const srcId = await readSourceIdentity(root);
      if (effectiveMode === "staging" && (!srcId.hasGit || srcId.dirtyTree || srcId.gitHead !== stagingSource.gitHead)) {
        throw new AtlasError("The staging source changed during the build. Prepare a fresh candidate.", 409);
      }

      stages.push({ step: "Recording release candidate", at: time(), status: "done" });
      const manifest = {
        schemaVersion: 1,
        candidateId,
        createdAt: time(),
        mode: effectiveMode,
        origin: effectiveMode === "staging" ? STAGING_PAGES.origin : settings.siteOrigin,
        ...(effectiveMode === "staging" ? { destination: STAGING_PAGES.project } : {}),
        approvedContentDigest,
        sourceIdentity: srcId,
        mediaCount,
        routeInventory,
        health: {
          count: health.count,
          routes: health.routes,
          bytes: health.bytes,
          mediaBytes: health.mediaBytes,
          javascriptGzip: health.javascriptGzip,
          cssGzip: health.cssGzip,
        },
        compatibility,
        files: health.files,
        artifactDigest,
        status: "verified",
        stages,
      };
      await saveJson(path.join(candDir, "manifest.json"), manifest);
      const attestation = await signCandidate({ prodDir, candDir, manifest });
      manifest.attestation = attestation;

      if (effectiveMode === "staging") {
        ledger.staging.activeCandidateId = candidateId;
        ledger.staging.updatedAt = time();
        await saveLedger(ledger);
        await pruneCandidates(ledger);
        return sanitizeManifest(manifest, approvedContentDigest);
      }

      // Record state transition safely in ledger
      const nextProdState = RELEASE_STATES.CANDIDATE_VERIFIED;
      if (ledger.production.currentState === RELEASE_STATES.UNCONFIGURED) {
        assertTransition(RELEASE_STATES.UNCONFIGURED, RELEASE_STATES.CANDIDATE_PREPARED);
        assertTransition(RELEASE_STATES.CANDIDATE_PREPARED, nextProdState);
      } else {
        assertTransition(ledger.production.currentState, RELEASE_STATES.CANDIDATE_PREPARED);
        assertTransition(RELEASE_STATES.CANDIDATE_PREPARED, nextProdState);
      }
      ledger.production.currentState = nextProdState;
      ledger.production.latestVerifiedCandidateId = candidateId;
      ledger.production.activeCandidateId = candidateId;
      ledger.production.updatedAt = time();
      if (ALLOWED_TRANSITIONS[ledger.simulation.currentState]?.has(RELEASE_STATES.CANDIDATE_PREPARED)) {
        assertTransition(ledger.simulation.currentState, RELEASE_STATES.CANDIDATE_PREPARED);
        assertTransition(RELEASE_STATES.CANDIDATE_PREPARED, nextProdState);
        ledger.simulation.currentState = nextProdState;
        ledger.simulation.activeCandidateId = candidateId;
        ledger.simulation.updatedAt = time();
      }
      await saveLedger(ledger);
      await pruneCandidates(ledger);
      return sanitizeManifest(manifest, approvedContentDigest);
    } catch (error) {
      await rm(candDir, { recursive: true, force: true });
      throw error;
    } finally {
      await releaseLock();
    }
  }

  async function verifyCandidate(candidateId) {
    if (!CANDIDATE_ID_PATTERN.test(candidateId || "")) throw new AtlasError("Invalid release candidate identifier.");
    const candDir = path.join(candidatesDir, candidateId);
    let manifest;
    try {
      await assertRegularDirectory(candidatesDir, candDir, "candidate directory");
      manifest = await readJson(await regularFile(candDir, "manifest.json"));
    } catch (error) {
      if (error.code === "ENOENT") throw new AtlasError(`Release candidate "${candidateId}" was not found.`, 404);
      if (error instanceof SyntaxError) throw new AtlasError("Release candidate manifest is corrupt; prepare a fresh candidate.", 409);
      throw error;
    }
    if (manifest?.candidateId !== candidateId || !Array.isArray(manifest.files) ||
        manifest.files.some((file) => !file || typeof file.name !== "string" ||
          /[\\:\0]/.test(file.name) || file.name.split("/").some((part) => !part || part === "." || part === "..") ||
          !Number.isSafeInteger(file.bytes) || file.bytes < 0 || !/^[a-f0-9]{64}$/.test(file.sha256)) ||
        new Set(manifest.files.map((file) => file.name)).size !== manifest.files.length) {
      throw new AtlasError("Release candidate manifest has an invalid structure.", 409);
    }
    const artifactDir = path.join(candDir, "artifact");
    const approved = await drafts.approved();
    const currentApprovedDigest = digest(json(approved));
    const stale = currentApprovedDigest !== manifest.approvedContentDigest;

    const missingFiles = [];
    const extraFiles = [];
    const modifiedFiles = [];
    const securityIssues = [];

    let actualNames = new Set();
    let artifactSafe = true;
    try {
      await assertRegularDirectory(candidatesDir, candDir, "candidate directory");
      await assertRegularDirectory(candDir, artifactDir, "candidate artifact directory");
      actualNames = new Set(await filesUnder(artifactDir));
    } catch (error) {
      if (error.code === "ENOENT") {
        actualNames = new Set();
      } else {
        artifactSafe = false;
        securityIssues.push(error.message);
      }
    }

    const expectedMap = new Map((manifest.files ?? []).map((f) => [f.name, f]));
    if (artifactSafe) {
      for (const [name, expected] of expectedMap.entries()) {
        if (!actualNames.has(name)) {
          missingFiles.push(name);
          continue;
        }
        try {
          const verifiedPath = await regularFile(artifactDir, name);
          const data = await readFile(verifiedPath);
          if (fileSha256(data) !== expected.sha256) modifiedFiles.push(name);
        } catch (error) {
          securityIssues.push(`Artifact file "${name}" failed containment check: ${error.message}`);
        }
      }
      for (const actual of actualNames) {
        if (!expectedMap.has(actual)) extraFiles.push(actual);
      }
    }

    const attestation = await verifyAttestation({ prodDir, candDir, manifest, requireAttestation: true });
    const attestationFailed = !attestation.verified;
    const tampered =
      missingFiles.length > 0 ||
      extraFiles.length > 0 ||
      modifiedFiles.length > 0 ||
      securityIssues.length > 0 ||
      attestationFailed;

    const issues = [...securityIssues];
    if (stale) issues.push("Approved site content changed after this candidate was built; prepare a fresh release candidate.");
    if (missingFiles.length) issues.push(`${missingFiles.length} file(s) missing from immutable candidate artifact.`);
    if (extraFiles.length) issues.push(`${extraFiles.length} unexpected extra file(s) detected inside candidate artifact.`);
    if (modifiedFiles.length) issues.push(`${modifiedFiles.length} file(s) failed SHA-256 integrity verification.`);
    if (attestationFailed) issues.push(...attestation.issues);

    return {
      candidateId,
      valid: !stale && !tampered,
      stale,
      tampered,
      attestationFailed,
      attestation,
      missingFiles,
      extraFiles,
      modifiedFiles,
      issues,
      manifest: sanitizeManifest({ ...manifest, attestation }, currentApprovedDigest),
    };
  }

  async function simulateStaging({ candidateId, destination, scenario = "success", confirmation } = {}) {
    assertStagingDestination(destination);
    if (confirmation !== "SIMULATE DEPLOY") throw new AtlasError("Enter SIMULATE DEPLOY for the staging rehearsal.");
    const releaseLock = await acquireOperationLock(prodDir, "simulate-staging");
    try {
      const ledger = await readLedger();
      const staging = ledger.staging;
      if (staging.currentState === RELEASE_STATES.REMOTE_STATE_UNKNOWN || staging.inFlight) {
        throw new AtlasError("Reconcile the interrupted staging rehearsal before retrying.", 409);
      }
      if (!candidateId || candidateId !== staging.activeCandidateId) throw new AtlasError("Select the latest staging candidate.", 409);
      const verification = await verifyCandidate(candidateId);
      const manifest = verification.manifest;
      if (!verification.valid || manifest.mode !== "staging" || manifest.destination !== destination ||
          manifest.origin !== STAGING_PAGES.origin) throw new AtlasError("Staging candidate is stale, damaged or has the wrong destination.", 409);
      const source = await readSourceIdentity(root);
      if (!source.hasGit || source.dirtyTree || source.gitHead !== manifest.sourceIdentity.gitHead) {
        throw new AtlasError("The staging source revision changed. Prepare a fresh candidate from a clean checkout.", 409);
      }
      if (!SIMULATION_SCENARIOS.some((item) => item.id === scenario)) throw new AtlasError("Unknown staging simulation scenario.");
      staging.inFlight = { candidateId, scenario, revision: source.gitHead, startedAt: time() };
      staging.currentState = RELEASE_STATES.DEPLOYING;
      await saveLedger(ledger);
      const raw = await simAdapter.initiateDeploy({ candidate: manifest, scenario });
      const result = simAdapter.interpretResult(raw);
      let status = null;
      if (result.ok) {
        status = matchStagingDeployment({ result: [{
          id: result.deploymentId, project_name: destination, environment: "production",
          deployment_trigger: { metadata: { branch: STAGING_PAGES.branch, commit_hash: source.gitHead } },
          latest_stage: { name: "deploy", status: raw.forceVerifyFailure ? "failure" : "success" },
        }] }, { deploymentId: result.deploymentId, revision: source.gitHead });
      }
      const finalState = result.ok ? (status?.status === "success" ? RELEASE_STATES.DEPLOYED : RELEASE_STATES.FAILED) :
        result.reconciliationRequired ? RELEASE_STATES.REMOTE_STATE_UNKNOWN : RELEASE_STATES.FAILED;
      const entry = {
        id: `staging-sim-${token().slice(0, 10)}`, deploymentId: result.deploymentId || null,
        versionId: result.versionId || null, candidateId, destination, revision: source.gitHead,
        artifactDigest: manifest.artifactDigest, approvedContentDigest: manifest.approvedContentDigest,
        scenario, finalState, providerStatus: status?.status ?? null,
        failureKind: result.ok && status?.status !== "success" ? "remote_verification_failed" : result.failureKind,
        reconciliationRequired: Boolean(result.reconciliationRequired), simulated: true, externalCallsMade: 0, recordedAt: time(),
      };
      staging.inFlight = null;
      staging.currentState = finalState;
      if (finalState === RELEASE_STATES.DEPLOYED) staging.activeDeploymentId = entry.deploymentId;
      staging.lastDeployment = entry;
      staging.deployments = recordStaging(staging.deployments, entry);
      staging.updatedAt = time();
      await saveLedger(ledger);
      return entry;
    } finally { await releaseLock(); }
  }

  async function rollbackStaging({ destination, targetDeploymentId, confirmation, scenario = "rollback_success" } = {}) {
    assertStagingDestination(destination);
    if (confirmation !== "SIMULATE ROLLBACK") throw new AtlasError("Enter SIMULATE ROLLBACK for the staging rehearsal.");
    const releaseLock = await acquireOperationLock(prodDir, "rollback-staging");
    try {
      const ledger = await readLedger();
      const staging = ledger.staging;
      if (staging.currentState === RELEASE_STATES.REMOTE_STATE_UNKNOWN || staging.inFlight) {
        throw new AtlasError("Reconcile the interrupted staging rehearsal before rollback.", 409);
      }
      const target = staging.deployments.findLast((entry) => entry.finalState === RELEASE_STATES.DEPLOYED &&
        entry.destination === destination && entry.deploymentId === targetDeploymentId);
      if (!target) throw new AtlasError("Select a verified staging deployment to restore.", 409);
      const verification = await verifyCandidate(target.candidateId);
      if (verification.tampered || verification.manifest.destination !== destination ||
          verification.manifest.artifactDigest !== target.artifactDigest) {
        throw new AtlasError("The retained staging candidate failed integrity verification.", 409);
      }
      const result = await simAdapter.executeRollback({ targetDeployment: target, scenario });
      const entry = { ...target, id: `staging-rb-${token().slice(0, 10)}`, scenario,
        finalState: result.ok ? RELEASE_STATES.ROLLED_BACK : RELEASE_STATES.FAILED,
        failureKind: result.failureKind ?? null, simulated: true, externalCallsMade: 0, recordedAt: time() };
      staging.currentState = entry.finalState;
      if (entry.finalState === RELEASE_STATES.ROLLED_BACK) staging.activeDeploymentId = entry.deploymentId;
      staging.lastDeployment = entry;
      staging.deployments = recordStaging(staging.deployments, entry);
      staging.updatedAt = time();
      await saveLedger(ledger);
      return entry;
    } finally { await releaseLock(); }
  }

  async function reconcileStaging({ destination, confirmation, outcome } = {}) {
    assertStagingDestination(destination);
    if (confirmation !== "RECONCILE STAGING" || !["success", "failure"].includes(outcome)) {
      throw new AtlasError("Confirm the simulated staging status before reconciliation.");
    }
    const releaseLock = await acquireOperationLock(prodDir, "reconcile-staging");
    try {
      const ledger = await readLedger();
      const staging = ledger.staging;
      if (!staging.inFlight && staging.currentState !== RELEASE_STATES.REMOTE_STATE_UNKNOWN) {
        throw new AtlasError("No interrupted staging rehearsal needs reconciliation.", 409);
      }
      const previous = staging.inFlight || staging.lastDeployment;
      const verification = await verifyCandidate(previous.candidateId);
      if (verification.tampered || verification.manifest.destination !== destination) {
        throw new AtlasError("The interrupted staging candidate failed integrity verification.", 409);
      }
      const deploymentId = previous.deploymentId || `sim-reconciled-${token().slice(0, 10)}`;
      const revision = previous.revision;
      const status = matchStagingDeployment({ result: [{ id: deploymentId, project_name: destination,
        environment: "production", deployment_trigger: { metadata: { branch: STAGING_PAGES.branch, commit_hash: revision } },
        latest_stage: { name: "deploy", status: outcome } }] }, { deploymentId, revision });
      if (!status) throw new AtlasError("The simulated provider status could not be matched.", 409);
      const entry = { id: `staging-rec-${token().slice(0, 10)}`, deploymentId,
        versionId: outcome === "success" ? `sim-ver-${verification.manifest.artifactDigest.slice(0, 10)}` : null,
        candidateId: previous.candidateId, destination, revision, artifactDigest: verification.manifest.artifactDigest,
        approvedContentDigest: verification.manifest.approvedContentDigest, scenario: "reconciled",
        finalState: outcome === "success" ? RELEASE_STATES.DEPLOYED : RELEASE_STATES.FAILED,
        failureKind: outcome === "success" ? null : "provider_rejection", reconciliationRequired: false,
        simulated: true, externalCallsMade: 0, recordedAt: time() };
      staging.inFlight = null;
      staging.currentState = entry.finalState;
      if (entry.finalState === RELEASE_STATES.DEPLOYED) staging.activeDeploymentId = entry.deploymentId;
      staging.lastDeployment = entry;
      staging.deployments = recordStaging(staging.deployments, entry);
      staging.updatedAt = time();
      await saveLedger(ledger);
      return entry;
    } finally { await releaseLock(); }
  }

  async function simulateDeploy({ candidateId, scenario = "success", confirmation } = {}) {
    if (confirmation !== "SIMULATE DEPLOY") {
      throw new AtlasError("Enter SIMULATE DEPLOY to run an isolated local publication simulation.");
    }
    const releaseLock = await acquireOperationLock(prodDir, "simulate-deploy");
    try {
      const ledger = await readLedger();
      const targetId = candidateId || ledger.simulation.activeCandidateId || ledger.production.latestVerifiedCandidateId;
      if (!targetId) throw new AtlasError("Prepare a local release candidate before running publication simulation.");

      const verification = await verifyCandidate(targetId);
      if (verification.manifest.mode === "staging") throw new AtlasError("Use the separate staging rehearsal.", 409);
      if (verification.tampered) {
        throw new AtlasError(`Candidate "${targetId}" failed integrity verification: ${verification.issues.join(" ")}`, 409);
      }
      if (verification.stale) {
        throw new AtlasError(`Candidate "${targetId}" is stale because approved content changed. Prepare a fresh candidate first.`, 409);
      }

      const stageLog = [];
      let simState = ledger.simulation.currentState;
      if (!ALLOWED_TRANSITIONS[simState]?.has(RELEASE_STATES.AWAITING_AUTHORIZATION)) {
        simState = assertTransition(simState, RELEASE_STATES.CANDIDATE_PREPARED);
        simState = assertTransition(simState, RELEASE_STATES.CANDIDATE_VERIFIED);
      }
      simState = assertTransition(simState, RELEASE_STATES.AWAITING_AUTHORIZATION);
      stageLog.push({ step: "Awaiting authorization", state: simState, at: time() });

      simState = assertTransition(simState, RELEASE_STATES.DEPLOYING);
      stageLog.push({ step: "Uploading release (simulation)", state: simState, at: time() });
      ledger.simulation.inFlight = { candidateId: targetId, scenario, startedAt: time(), state: simState };
      ledger.simulation.currentState = simState;
      await saveLedger(ledger);

      const candDir = path.join(candidatesDir, targetId);
      const manifest = await readJson(path.join(candDir, "manifest.json"));
      const rawDeploy = await simAdapter.initiateDeploy({ candidate: manifest, scenario });
      const interpreted = simAdapter.interpretResult(rawDeploy);

      let verifyOutcome = null;
      if (interpreted.ok) {
        simState = assertTransition(simState, RELEASE_STATES.VERIFYING_REMOTE);
        stageLog.push({ step: "Verifying deployed website (simulation)", state: simState, at: time() });
        verifyOutcome = await simAdapter.verifyRemote({ candidate: manifest, deployResult: rawDeploy, scenario });
        simState = verifyOutcome.verified
          ? assertTransition(simState, RELEASE_STATES.DEPLOYED)
          : assertTransition(simState, RELEASE_STATES.FAILED);
      } else if (interpreted.targetState === RELEASE_STATES.REMOTE_STATE_UNKNOWN) {
        simState = assertTransition(simState, RELEASE_STATES.REMOTE_STATE_UNKNOWN);
      } else {
        simState = assertTransition(simState, RELEASE_STATES.FAILED);
      }
      stageLog.push({ step: "Recording result", state: simState, at: time() });

      const entry = {
        id: `sim-${token().slice(0, 10)}`,
        deploymentId: interpreted.deploymentId || `sim-attempt-${token().slice(0, 6)}`,
        versionId: interpreted.versionId || null,
        candidateId: targetId,
        approvedContentDigest: manifest.approvedContentDigest,
        scenario,
        finalState: simState,
        failureKind: verifyOutcome && !verifyOutcome.verified ? verifyOutcome.failureKind : interpreted.failureKind,
        message: cleanLog(verifyOutcome && !verifyOutcome.verified ? verifyOutcome.message : interpreted.message),
        reconciliationRequired: Boolean(interpreted.reconciliationRequired),
        retrySafe: Boolean(interpreted.retrySafe),
        verifyOutcome,
        stageLog,
        simulated: true,
        externalCallsMade: 0,
        recordedAt: time(),
      };

      ledger.simulation.inFlight = null;
      ledger.simulation.currentState = simState;
      ledger.simulation.lastDeployment = entry;
      ledger.simulation.deployments = recordSimulation(ledger.simulation.deployments, entry);
      ledger.simulation.updatedAt = time();
      await saveLedger(ledger);
      return entry;
    } finally {
      await releaseLock();
    }
  }

  async function reconcileInterruptedSimulation() {
    const releaseLock = await acquireOperationLock(prodDir, "reconcile-simulation");
    try {
      const ledger = await readLedger();
      if (!ledger.simulation.inFlight && ledger.simulation.currentState !== RELEASE_STATES.DEPLOYING) {
        return { reconciled: false, currentState: ledger.simulation.currentState };
      }
      const nextState = ALLOWED_TRANSITIONS[ledger.simulation.currentState]?.has(RELEASE_STATES.REMOTE_STATE_UNKNOWN)
        ? assertTransition(ledger.simulation.currentState, RELEASE_STATES.REMOTE_STATE_UNKNOWN)
        : RELEASE_STATES.REMOTE_STATE_UNKNOWN;
      ledger.simulation.currentState = nextState;
      ledger.simulation.inFlight = null;
      ledger.simulation.updatedAt = time();
      await saveLedger(ledger);
      return { reconciled: true, currentState: nextState };
    } finally {
      await releaseLock();
    }
  }

  async function simulateRollback({ targetDeploymentId, scenario = "rollback_success", confirmation } = {}) {
    if (confirmation !== "SIMULATE ROLLBACK") {
      throw new AtlasError("Enter SIMULATE ROLLBACK to run a local rollback simulation.");
    }
    const releaseLock = await acquireOperationLock(prodDir, "simulate-rollback");
    try {
      const ledger = await readLedger();
      const target = (ledger.simulation.deployments ?? []).findLast((d) =>
        isSuccessfulSimulation(d) && (!targetDeploymentId || d.deploymentId === targetDeploymentId || d.id === targetDeploymentId));
      const prep = simAdapter.prepareRollback({ targetDeployment: target });
      const result = await simAdapter.executeRollback({ targetDeployment: target, scenario });
      const approved = await drafts.approved();
      const currentApprovedDigest = digest(json(approved));

      let nextState = ledger.simulation.currentState;
      if (result.ok) {
        nextState = ALLOWED_TRANSITIONS[nextState]?.has(RELEASE_STATES.ROLLED_BACK)
          ? assertTransition(nextState, RELEASE_STATES.ROLLED_BACK)
          : RELEASE_STATES.ROLLED_BACK;
      } else if (ALLOWED_TRANSITIONS[nextState]?.has(RELEASE_STATES.FAILED)) {
        nextState = assertTransition(nextState, RELEASE_STATES.FAILED);
      }

      const entry = {
        id: `sim-rb-${token().slice(0, 8)}`,
        deploymentId: prep.targetDeploymentId,
        versionId: prep.targetVersionId,
        candidateId: prep.candidateId,
        approvedContentDigest: target.approvedContentDigest,
        driftFromApproved: currentApprovedDigest !== target.approvedContentDigest,
        scenario,
        finalState: nextState,
        failureKind: result.failureKind || null,
        message: result.message || `Simulated rollback to ${prep.targetVersionId} completed cleanly.`,
        simulated: true,
        externalCallsMade: 0,
        recordedAt: time(),
      };
      ledger.simulation.currentState = nextState;
      ledger.simulation.lastDeployment = entry;
      ledger.simulation.deployments = recordSimulation(ledger.simulation.deployments, entry);
      ledger.simulation.updatedAt = time();
      await saveLedger(ledger);
      return entry;
    } finally {
      await releaseLock();
    }
  }

  async function getAttestationKeyStatus() {
    return getWorkstationKeyStatus(prodDir);
  }

  async function rotateAttestationKey({ reason } = {}) {
    const releaseLock = await acquireOperationLock(prodDir, "rotate-attestation-key");
    try {
      return await rotateWorkstationKey(prodDir, { reason });
    } finally {
      await releaseLock();
    }
  }

  async function getStatus() {
    const [workspace, approved, settings, ledger, candidates, attestationKey] = await Promise.all([
      drafts.get().catch(() => null),
      drafts.approved().catch(() => null),
      config.read(),
      readLedger(),
      listCandidates(),
      getWorkstationKeyStatus(prodDir).catch(() => null),
    ]);

    const approvedErrors = approved ? validateContent(approved) : ["Approved content unreadable"];
    const approvedContentDigest = approved ? digest(json(approved)) : null;
    const latestCandidate = sanitizeManifest(candidates.find((item) => item.mode !== "staging"), approvedContentDigest);
    const stagingCandidate = candidates.find((item) => item.candidateId === ledger.staging.activeCandidateId);
    const candidateCurrent = Boolean(latestCandidate && latestCandidate.approvedContentDigest === approvedContentDigest);
    const candidateVerified = Boolean(latestCandidate && candidateCurrent && latestCandidate.status === "verified");

    const draftCount = workspace ? Object.values(workspace.decisions).filter((d) => d === "draft").length : 0;
    const readyCount = workspace ? Object.values(workspace.decisions).filter((d) => ["ready", "withdraw", "archived"].includes(d)).length : 0;
    const hasApprovedLocalChanges = Boolean(workspace && approved && digest(json(approved)) !== workspace.baseDigest)
      || Boolean(workspace && summarizeChanges(workspace.base, workspace.content).length > 0);

    const cfConfig = cfAdapter.inspectConfig(settings);
    const cfCreds = cfAdapter.checkCredentials();
    const holdingMode = settings.deploymentMode !== "git" || !cfConfig.configured || !cfCreds.present;
    const productionEnabled = Boolean(cfConfig.configured && cfCreds.present && settings.deploymentMode === "git");
    const lastRealDeployment = ledger.production.lastDeployment;
    const liveStateKnown = Boolean(lastRealDeployment && ledger.production.currentState === RELEASE_STATES.DEPLOYED);
    const matchesLastVerifiedDeployment = Boolean(
      liveStateKnown && approvedContentDigest && lastRealDeployment.approvedContentDigest === approvedContentDigest,
    );
    const needsReconciliation = ledger.production.currentState === RELEASE_STATES.REMOTE_STATE_UNKNOWN
      || ledger.simulation.currentState === RELEASE_STATES.REMOTE_STATE_UNKNOWN;

    const lifecycleStages = [
      { id: "savedLocally", label: "Saved locally", active: Boolean(workspace), detail: workspace?.savedAt ? `Saved ${workspace.savedAt}` : "Clean baseline" },
      { id: "approvedLocally", label: "Approved locally", active: approvedErrors.length === 0, detail: approvedErrors.length === 0 ? "src/content/approved.json is schema-valid" : `${approvedErrors.length} schema issue(s)` },
      { id: "preparedForPublication", label: "Prepared for publication", active: Boolean(latestCandidate), detail: latestCandidate ? `${latestCandidate.candidateId} (${latestCandidate.stale ? "Stale" : "Current"})` : "No release candidate built yet" },
      { id: "verifiedLocally", label: "Verified locally", active: candidateVerified, detail: candidateVerified ? "Export & hosting compatibility verified" : "Prepare candidate to verify locally" },
      { id: "publishedOnline", label: "Published online", active: false, detail: holdingMode ? "Not activated (Pre-Launch Holding Mode)" : "Pending authorized activation" },
      { id: "verifiedOnline", label: "Verified online", active: false, detail: "Awaiting Mission 015/016 live launch verification" },
    ];

    return {
      schemaVersion: 1,
      holdingMode,
      holdingNotice: "Online publishing has not been activated. You can continue managing and preparing website content locally.",
      productionEnabled,
      approvedContentDigest,
      currentApprovedValid: approvedErrors.length === 0,
      approvedErrorsCount: approvedErrors.length,
      lifecycleStages,
      approvedVsDeployed: {
        hasPrivateDrafts: draftCount > 0,
        privateDraftCount: draftCount,
        hasReadyChanges: readyCount > 0 || hasApprovedLocalChanges,
        readyChangeCount: readyCount,
        hasCandidate: Boolean(latestCandidate),
        candidateCurrent,
        candidateVerified,
        hostingConfigured: cfConfig.configured,
        credentialsPresent: cfCreds.present,
        productionEnabled,
        liveStateKnown,
        matchesLastVerifiedDeployment,
        publicationFailed: ledger.production.currentState === RELEASE_STATES.FAILED || ledger.simulation.currentState === RELEASE_STATES.FAILED,
        needsReconciliation,
        lastPublishedAt: lastRealDeployment?.recordedAt || null,
      },
      staging: { ...ledger.staging, candidate: sanitizeManifest(stagingCandidate, approvedContentDigest), target: STAGING_PAGES },
      production: {
        ...ledger.production,
        state: ledger.production.currentState,
      },
      simulation: {
        ...ledger.simulation,
        state: ledger.simulation.currentState,
        scenarios: SIMULATION_SCENARIOS,
        rollbackScenarios: ROLLBACK_SCENARIOS,
      },
      candidates: candidates.map((c) => sanitizeManifest(c, approvedContentDigest)),
      attestationKey,
      cloudflare: {
        adapterId: cfAdapter.id,
        displayName: cfAdapter.displayName,
        configured: cfConfig.configured,
        originValid: cfConfig.originValid,
        hasAccount: cfConfig.hasAccount,
        hasProject: cfConfig.hasProject,
        credentialsPresent: cfCreds.present,
        credentialSource: cfCreds.source,
        missingPrerequisites: [
          ...cfConfig.missing,
          ...(!cfCreds.present ? ["Scoped Cloudflare API token in workstation environment"] : []),
        ],
        wranglerConfigPreview: cfAdapter.buildWranglerConfigPreview({ settings }),
        pages: (() => {
          const pagesCfg = pagesAdapter.inspectConfig(settings);
          const pagesCreds = pagesAdapter.checkCredentials();
          return {
            adapterId: pagesAdapter.id,
            displayName: pagesAdapter.displayName,
            configured: pagesCfg.configured,
            originValid: pagesCfg.originValid,
            hasAccount: pagesCfg.hasAccount,
            hasProject: pagesCfg.hasProject,
            credentialsPresent: pagesCreds.present,
            credentialSource: pagesCreds.source,
            wranglerConfigPreview: pagesAdapter.buildWranglerConfigPreview({ settings }),
          };
        })(),
      },
    };
  }

  return {
    getStatus,
    prepareCandidate,
    verifyCandidate,
    simulateDeploy,
    simulateStaging,
    rollbackStaging,
    reconcileStaging,
    simulateRollback,
    reconcileInterruptedSimulation,
    listCandidates,
    getAttestationKeyStatus,
    rotateAttestationKey,
  };
}

async function copyRecursiveSafe(src, dst, root, state) {
  const realSrc = src;
  const info = await readDirOrFileType(realSrc);
  if (info === "dir") {
    await mkdir(dst, { recursive: true });
    for (const entry of await readdir(realSrc, { withFileTypes: true })) {
      const childSrc = path.join(realSrc, entry.name);
      const childDst = path.join(dst, entry.name);
      if (childSrc === state || entry.name === ".git" || entry.name === ".atlas" || entry.name === "node_modules" || entry.name === "out" || entry.name === ".next") continue;
      if (entry.isSymbolicLink()) continue;
      await copyRecursiveSafe(childSrc, childDst, root, state);
    }
  } else if (info === "file") {
    await mkdir(path.dirname(dst), { recursive: true });
    await copyFile(realSrc, dst);
  }
}

async function readDirOrFileType(target) {
  const { lstat } = await import("node:fs/promises");
  const st = await lstat(target);
  if (st.isSymbolicLink()) return "symlink";
  if (st.isDirectory()) return "dir";
  if (st.isFile()) return "file";
  return "other";
}
