import { existsSync, lstatSync } from "node:fs";
import path from "node:path";
import { AtlasError, cleanLog, secureHttps, time } from "./core.mjs";

export const HOSTING_LIMITS = Object.freeze({
  maxFiles: 20_000,
  maxAssetBytes: 25 * 1024 * 1024,
  requiredFiles: Object.freeze(["index.html", "404.html", "_headers", "robots.txt", "sitemap.xml"]),
});

export const SIMULATION_SCENARIOS = Object.freeze([
  { id: "success", label: "Successful simulated publish & verification" },
  { id: "rejected", label: "Provider rejects deployment payload" },
  { id: "missing_credentials", label: "Missing workstation deployment token" },
  { id: "invalid_config", label: "Invalid domain or account configuration" },
  { id: "expired_authorization", label: "Expired token or authorization" },
  { id: "rate_limited", label: "Provider API rate limit (429)" },
  { id: "network_interruption", label: "Network drops mid-upload (unknown remote state)" },
  { id: "process_interruption", label: "Workstation process exits mid-deploy" },
  { id: "malformed_response", label: "Malformed provider JSON response" },
  { id: "timeout", label: "Provider deployment timed out" },
  { id: "unknown_remote_outcome", label: "Upload finished but remote state uncertain" },
  { id: "remote_verification_failed", label: "Upload succeeded but live route digest mismatch" },
]);

export const ROLLBACK_SCENARIOS = Object.freeze([
  { id: "rollback_success", label: "Successful simulated rollback" },
  { id: "rollback_failed", label: "Simulated rollback failure" },
  { id: "rollback_unsupported", label: "Provider target lacks retained previous version" },
]);

export function evaluateHostingCompatibility(health, { target = "cloudflare-workers-static-assets" } = {}) {
  const providerTarget = target === "cloudflare-pages" ? "cloudflare-pages" : "cloudflare-workers-static-assets";
  const files = Array.isArray(health?.files) ? health.files : [];
  const count = Number.isFinite(health?.count) ? health.count : files.length;
  const totalBytes = Number.isFinite(health?.bytes) ? health.bytes : files.reduce((sum, f) => sum + (f.bytes || 0), 0);
  const names = new Set(files.map((f) => f.name));
  const blockingReasons = [...(health?.issues ?? [])];
  const warnings = [];

  if (count > HOSTING_LIMITS.maxFiles) {
    blockingReasons.push(`Export contains ${count} files, exceeding the Cloudflare free-tier 20,000-file limit.`);
  }
  const oversizedFiles = files.filter((f) => f.bytes > HOSTING_LIMITS.maxAssetBytes)
    .map((f) => ({ path: f.name, bytes: f.bytes }));
  for (const item of oversizedFiles) {
    blockingReasons.push(`Asset "${item.path}" (${(item.bytes / 1024 ** 2).toFixed(2)} MiB) exceeds the 25 MiB per-file limit.`);
  }

  const missingRequired = files.length
    ? HOSTING_LIMITS.requiredFiles.filter((req) => !names.has(req))
    : [];
  for (const req of missingRequired) {
    blockingReasons.push(`Missing required static hosting file "${req}".`);
  }

  const videoAssets = files.filter((f) => /\.(?:mp4|webm)$/i.test(f.name))
    .map((f) => ({ path: f.name, bytes: f.bytes }));
  if (videoAssets.length > 0 && providerTarget !== "cloudflare-pages") {
    warnings.push(
      `Contains ${videoAssets.length} video file(s): Cloudflare Workers Static Assets natively returns 200 OK instead of 206 Partial Content for HTTP Range requests unless handled via a Worker range wrapper or Cloudflare Pages. Verify video playback & seeking during Mission 015.`,
    );
  }

  const largestFile = files.reduce(
    (best, cur) => (!best || cur.bytes > best.bytes ? { path: cur.name, bytes: cur.bytes } : best),
    null,
  );

  return {
    providerTarget,
    checkedAt: time(),
    compatible: blockingReasons.length === 0,
    fileCount: count,
    totalBytes,
    largestFile,
    oversizedFiles,
    missingRequired,
    videoAssets,
    limits: { maxFiles: HOSTING_LIMITS.maxFiles, maxAssetBytes: HOSTING_LIMITS.maxAssetBytes },
    blockingReasons,
    warnings,
  };
}

export function createSimulationAdapter({ defaultScenario = "success" } = {}) {
  function interpretResult(raw) {
    if (!raw || typeof raw !== "object" || typeof raw.scenario !== "string") {
      return {
        ok: false,
        targetState: "FAILED",
        failureKind: "malformed_response",
        retrySafe: false,
        reconciliationRequired: true,
        message: "Simulation received a malformed adapter response; treat deployment state as uncertain until reconciled.",
      };
    }
    return {
      ok: Boolean(raw.ok),
      targetState: raw.targetState,
      failureKind: raw.failureKind || null,
      retrySafe: Boolean(raw.retrySafe),
      reconciliationRequired: Boolean(raw.reconciliationRequired),
      message: raw.message || "",
      deploymentId: raw.deploymentId || null,
      versionId: raw.versionId || null,
      simulated: true,
      externalCallsMade: 0,
    };
  }

  return {
    id: "simulation",
    displayName: "Local Simulation Adapter (Offline / Zero Network)",
    isSimulated: true,
    inspectConfig(settings) {
      return {
        configured: true,
        mode: "simulated",
        targetOrigin: settings?.siteOrigin || "https://example.invalid",
        missing: [],
      };
    },
    checkReadiness(status) {
      const blockers = [];
      if (!status?.hasCandidate) blockers.push("Prepare a verified local release candidate before simulating deployment.");
      return { ready: blockers.length === 0, blockers };
    },
    checkCredentials() {
      return { present: true, source: "none-required-for-simulation", masked: "(local-simulation)" };
    },
    checkCompatibility(health) {
      return evaluateHostingCompatibility(health);
    },
    async initiateDeploy({ candidate, scenario = defaultScenario }) {
      const deploymentId = `sim-dep-${candidate.candidateId.slice(0, 8)}-${Date.now().toString(36)}`;
      const versionId = `sim-ver-${candidate.artifactDigest.slice(0, 10)}`;
      switch (scenario) {
        case "success":
          return { scenario, ok: true, targetState: "VERIFYING_REMOTE", deploymentId, versionId, simulated: true, externalCallsMade: 0, message: "Simulated upload accepted locally." };
        case "remote_verification_failed":
          return { scenario, ok: true, targetState: "VERIFYING_REMOTE", deploymentId, versionId, simulated: true, externalCallsMade: 0, forceVerifyFailure: true, message: "Simulated upload accepted; awaiting verification." };
        case "rejected":
          return { scenario, ok: false, targetState: "FAILED", failureKind: "provider_rejection", retrySafe: true, reconciliationRequired: false, message: "Simulated provider rejected candidate payload (policy/size rule)." };
        case "missing_credentials":
          return { scenario, ok: false, targetState: "FAILED", failureKind: "credential_failure", retrySafe: true, reconciliationRequired: false, message: "Simulated deployment blocked: scoped hosting token is missing." };
        case "invalid_config":
          return { scenario, ok: false, targetState: "FAILED", failureKind: "configuration_failure", retrySafe: true, reconciliationRequired: false, message: "Simulated deployment blocked: account, project, or HTTPS origin configuration is incomplete." };
        case "expired_authorization":
          return { scenario, ok: false, targetState: "FAILED", failureKind: "credential_failure", retrySafe: true, reconciliationRequired: false, message: "Simulated deployment rejected: hosting API token expired or lacks required scope." };
        case "rate_limited":
          return { scenario, ok: false, targetState: "FAILED", failureKind: "provider_rejection", retrySafe: true, reconciliationRequired: false, message: "Simulated provider returned HTTP 429 rate limit. Retry later cleanly." };
        case "network_interruption":
          return { scenario, ok: false, targetState: "REMOTE_STATE_UNKNOWN", failureKind: "network_failure", retrySafe: false, reconciliationRequired: true, deploymentId, message: "Simulated network connection dropped after upload began. Remote state is unknown — reconcile before retrying." };
        case "process_interruption":
          return { scenario, ok: false, targetState: "REMOTE_STATE_UNKNOWN", failureKind: "unknown_outcome", retrySafe: false, reconciliationRequired: true, deploymentId, interruptedMidFlight: true, message: "Simulated process interruption while deployment was in flight. Remote state is unknown." };
        case "malformed_response":
          return { brokenPayload: true };
        case "timeout":
          return { scenario, ok: false, targetState: "REMOTE_STATE_UNKNOWN", failureKind: "network_failure", retrySafe: false, reconciliationRequired: true, deploymentId, message: "Simulated provider confirmation timed out. Do not auto-retry without checking remote state." };
        case "unknown_remote_outcome":
          return { scenario, ok: false, targetState: "REMOTE_STATE_UNKNOWN", failureKind: "unknown_outcome", retrySafe: false, reconciliationRequired: true, deploymentId, message: "Simulated upload completed but provider did not confirm active serving version." };
        default:
          throw new AtlasError(`Unknown simulation scenario "${scenario}".`);
      }
    },
    interpretResult,
    async verifyRemote({ candidate, deployResult }) {
      if (deployResult?.forceVerifyFailure) {
        return {
          verified: false,
          failureKind: "remote_verification_failed",
          message: "Simulated remote check detected content digest mismatch on target routes.",
          checkedAt: time(),
          simulated: true,
        };
      }
      return {
        verified: true,
        candidateId: candidate.candidateId,
        approvedContentDigest: candidate.approvedContentDigest,
        checkedRoutes: candidate.routeInventory?.length ?? 0,
        checkedAt: time(),
        simulated: true,
      };
    },
    getDeploymentIdentity(deployResult) {
      return {
        deploymentId: deployResult?.deploymentId || null,
        versionId: deployResult?.versionId || null,
        simulated: true,
      };
    },
    prepareRollback({ targetDeployment }) {
      if (!targetDeployment || !targetDeployment.versionId) {
        throw new AtlasError("Select a previously completed simulated deployment with a version ID to roll back.");
      }
      return {
        targetDeploymentId: targetDeployment.deploymentId,
        targetVersionId: targetDeployment.versionId,
        candidateId: targetDeployment.candidateId,
        simulated: true,
      };
    },
    async executeRollback({ targetDeployment, scenario = "rollback_success" }) {
      if (scenario === "rollback_unsupported") {
        return { ok: false, targetState: "FAILED", failureKind: "rollback_unsupported", message: "Simulated provider target has no retained asset manifest for this version.", simulated: true, externalCallsMade: 0 };
      }
      if (scenario === "rollback_failed") {
        return { ok: false, targetState: "FAILED", failureKind: "rollback_failed", message: "Simulated rollback call failed at edge routing layer; live state preserved or requires inspection.", simulated: true, externalCallsMade: 0 };
      }
      if (scenario !== "rollback_success") {
        throw new AtlasError(`Unknown rollback simulation scenario "${scenario}".`);
      }
      return {
        ok: true,
        targetState: "ROLLED_BACK",
        restoredDeploymentId: targetDeployment.deploymentId,
        restoredVersionId: targetDeployment.versionId,
        restoredCandidateId: targetDeployment.candidateId,
        approvedContentDigest: targetDeployment.approvedContentDigest,
        simulated: true,
        externalCallsMade: 0,
        completedAt: time(),
      };
    },
  };
}

export function createCloudflareStaticAssetsAdapter({ env = process.env, exec = null, allowLiveNetwork = false } = {}) {
  function inspectConfig(settings = {}) {
    const missing = [];
    let originValid = false;
    try {
      const parsed = secureHttps(settings.siteOrigin || "", { originOnly: true });
      originValid = !parsed.hostname.endsWith(".invalid") && !parsed.hostname.endsWith(".example");
    } catch { /* reported below */ }

    if (!originValid) missing.push("Authorized production HTTPS domain (siteOrigin)");
    if (!settings.cloudflareAccount) missing.push("Cloudflare Account ID");
    if (!settings.cloudflareProject) missing.push("Cloudflare Worker / project name");
    if (settings.deploymentMode !== "git" && settings.deploymentMode !== "cloudflare-static") {
      missing.push("Owner-authorized live deployment activation (currently holding/disabled)");
    }

    return {
      configured: missing.length === 0,
      originValid,
      hasAccount: Boolean(settings.cloudflareAccount),
      hasProject: Boolean(settings.cloudflareProject),
      deploymentMode: settings.deploymentMode || "disabled",
      missing,
    };
  }

  function checkCredentials() {
    const source = env.ATLAS_CF_API_TOKEN ? "ATLAS_CF_API_TOKEN"
      : env.CLOUDFLARE_API_TOKEN ? "CLOUDFLARE_API_TOKEN"
        : null;
    const tokenValue = source ? env[source] : "";
    const present = Boolean(tokenValue && tokenValue.trim().length >= 16);
    return {
      present,
      source: present ? source : null,
      masked: present ? `[configured:${source}]` : null,
    };
  }

  function buildWranglerConfigPreview({ settings = {} } = {}) {
    return {
      name: settings.cloudflareProject || "mln-corporate-showroom",
      compatibility_date: "2026-12-01",
      assets: {
        directory: "./out",
        html_handling: "auto-trailing-slash",
        not_found_handling: "404-page",
      },
    };
  }

  function buildDeployArgs({ artifactDir, projectName }) {
    if (!artifactDir || !projectName) throw new AtlasError("Artifact directory and project name are required for Cloudflare deploy command.");
    return ["wrangler", "deploy", "--assets", artifactDir, "--name", projectName];
  }

  function buildRollbackArgs({ versionId, projectName }) {
    if (!versionId || !projectName) throw new AtlasError("Version ID and project name are required for Cloudflare rollback command.");
    return ["wrangler", "rollback", versionId, "--name", projectName];
  }

  function interpretResult(raw) {
    if (!raw || typeof raw !== "object") {
      return { ok: false, targetState: "REMOTE_STATE_UNKNOWN", failureKind: "malformed_response", reconciliationRequired: true, message: "Empty or non-object Cloudflare CLI output." };
    }
    if (raw.exitCode === 0 && raw.versionId) {
      return { ok: true, targetState: "VERIFYING_REMOTE", deploymentId: raw.deploymentId || raw.versionId, versionId: raw.versionId };
    }
    return {
      ok: false,
      targetState: raw.uncertain ? "REMOTE_STATE_UNKNOWN" : "FAILED",
      failureKind: raw.failureKind || "provider_rejection",
      reconciliationRequired: Boolean(raw.uncertain),
      message: cleanLog(raw.error || "Cloudflare Workers deployment did not complete cleanly."),
    };
  }

  function assertExecutionAllowed() {
    if (typeof exec === "function" && !allowLiveNetwork) return;
    throw new AtlasError(
      "Live external Cloudflare deployment is blocked by Mission 014 Pre-Launch Holding Mode safeguards. Use local simulation or await Mission 015 activation.",
      403,
    );
  }

  return {
    id: "cloudflare-workers-static-assets",
    displayName: "Cloudflare Workers Static Assets (Pre-Launch Contract)",
    isSimulated: false,
    inspectConfig,
    checkReadiness(status, settings) {
      const cfg = inspectConfig(settings);
      const creds = checkCredentials();
      const blockers = [...cfg.missing];
      if (!creds.present) blockers.push("Scoped Cloudflare API token in workstation environment (ATLAS_CF_API_TOKEN)");
      if (!status?.hasCandidate) blockers.push("Verified local release candidate");
      return { ready: blockers.length === 0, blockers };
    },
    checkCredentials,
    checkCompatibility(health) {
      return evaluateHostingCompatibility(health);
    },
    buildWranglerConfigPreview,
    buildDeployArgs,
    buildRollbackArgs,
    interpretResult,
    async initiateDeploy({ artifactDir, settings }) {
      assertExecutionAllowed();
      const cfg = inspectConfig(settings);
      const creds = checkCredentials();
      if (!cfg.configured) throw new AtlasError(`Configuration incomplete: ${cfg.missing.join(", ")}`, 400);
      if (!creds.present) throw new AtlasError("Missing Cloudflare API credentials in environment.", 401);
      const argv = buildDeployArgs({ artifactDir, projectName: settings.cloudflareProject });
      const raw = await exec(argv, { accountId: settings.cloudflareAccount });
      return interpretResult(raw);
    },
    async verifyRemote() {
      assertExecutionAllowed();
      throw new AtlasError("Live remote verification is deferred to Mission 015.", 403);
    },
    getDeploymentIdentity(deployResult) {
      return { deploymentId: deployResult?.deploymentId || null, versionId: deployResult?.versionId || null, simulated: false };
    },
    prepareRollback({ versionId, settings }) {
      if (!versionId) throw new AtlasError("Target Cloudflare Worker version ID is required for rollback.");
      return { versionId, argv: buildRollbackArgs({ versionId, projectName: settings?.cloudflareProject || "mln-corporate-showroom" }) };
    },
    async executeRollback({ versionId, settings }) {
      assertExecutionAllowed();
      const creds = checkCredentials();
      if (!creds.present) throw new AtlasError("Missing Cloudflare API credentials in environment.", 401);
      const argv = buildRollbackArgs({ versionId, projectName: settings.cloudflareProject });
      const raw = await exec(argv, { accountId: settings.cloudflareAccount });
      return interpretResult(raw);
    },
  };
}

const PAGES_PROJECT_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const PAGES_BRANCH_PATTERN = /^[a-zA-Z0-9._/-]{1,100}$/;

export function createCloudflarePagesAdapter({ env = process.env, exec = null, allowLiveNetwork = false } = {}) {
  function redactSecrets(text) {
    let output = cleanLog(String(text || ""));
    for (const key of ["ATLAS_CF_API_TOKEN", "CLOUDFLARE_API_TOKEN"]) {
      const val = env[key];
      if (val && val.trim().length >= 8) {
        output = output.replaceAll(val.trim(), `[REDACTED:${key}]`);
      }
    }
    return output;
  }

  function validateProjectName(projectName) {
    if (typeof projectName !== "string" || !PAGES_PROJECT_PATTERN.test(projectName)) {
      throw new AtlasError(
        "Invalid Cloudflare Pages project name. Use 1-63 lowercase letters, numbers, or hyphens without leading/trailing hyphens.",
        400,
      );
    }
    return projectName;
  }

  function validateBranchName(branch) {
    if (
      typeof branch !== "string"
      || !PAGES_BRANCH_PATTERN.test(branch)
      || branch.startsWith("-")
      || branch.includes("..")
    ) {
      throw new AtlasError("Invalid Cloudflare Pages deployment branch name.", 400);
    }
    return branch;
  }

  function validateArtifactDir(artifactDir) {
    if (typeof artifactDir !== "string" || !artifactDir.trim() || /[\0\r\n]/.test(artifactDir) || artifactDir.startsWith("-")) {
      throw new AtlasError("Invalid static export artifact directory for Cloudflare Pages deploy.", 400);
    }
    if (!existsSync(artifactDir)) {
      throw new AtlasError("Static export artifact directory does not exist.", 422);
    }
    const stat = lstatSync(artifactDir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new AtlasError("Static export artifact path must be a regular directory.", 422);
    }
    for (const required of ["index.html", "404.html", "_headers"]) {
      const target = path.join(artifactDir, required);
      if (!existsSync(target) || lstatSync(target).isSymbolicLink() || !lstatSync(target).isFile()) {
        throw new AtlasError(`Static export artifact directory is missing required file "${required}".`, 422);
      }
    }
    return artifactDir;
  }

  function validateCandidateForDeploy(candidate, currentApprovedDigest = null) {
    if (!candidate || typeof candidate !== "object") {
      throw new AtlasError("Verified release candidate manifest is required for Cloudflare Pages deployment.", 422);
    }
    if (candidate.stale) {
      throw new AtlasError("Release candidate is stale relative to approved content.", 409);
    }
    if (currentApprovedDigest && candidate.approvedContentDigest !== currentApprovedDigest) {
      throw new AtlasError("Release candidate approvedContentDigest does not match current approved content.", 409);
    }
    if (!candidate.artifactDigest || !candidate.approvedContentDigest) {
      throw new AtlasError("Release candidate is missing required content or artifact digests.", 422);
    }
    if (!candidate.attestation || !candidate.attestation.signature || candidate.attestation.algorithm !== "Ed25519") {
      throw new AtlasError("Release candidate is missing a valid Ed25519 workstation attestation.", 422);
    }
  }

  function inspectConfig(settings = {}) {
    const missing = [];
    let originValid = false;
    try {
      const parsed = secureHttps(settings.siteOrigin || "", { originOnly: true });
      originValid = !parsed.hostname.endsWith(".invalid") && !parsed.hostname.endsWith(".example");
    } catch { /* reported below */ }

    const projectValid = Boolean(settings.cloudflareProject && PAGES_PROJECT_PATTERN.test(settings.cloudflareProject));
    if (!originValid) missing.push("Authorized production HTTPS domain (siteOrigin)");
    if (!settings.cloudflareAccount) missing.push("Cloudflare Account ID");
    if (!projectValid) missing.push("Valid Cloudflare Pages project name");
    if (settings.deploymentMode !== "git" && settings.deploymentMode !== "cloudflare-pages") {
      missing.push("Owner-authorized live deployment activation (currently holding/disabled)");
    }

    return {
      configured: missing.length === 0,
      originValid,
      hasAccount: Boolean(settings.cloudflareAccount),
      hasProject: projectValid,
      deploymentMode: settings.deploymentMode || "disabled",
      missing,
    };
  }

  function checkCredentials() {
    const source = env.ATLAS_CF_API_TOKEN ? "ATLAS_CF_API_TOKEN"
      : env.CLOUDFLARE_API_TOKEN ? "CLOUDFLARE_API_TOKEN"
        : null;
    const tokenValue = source ? env[source] : "";
    const present = Boolean(tokenValue && tokenValue.trim().length >= 16);
    return {
      present,
      source: present ? source : null,
      masked: present ? `[configured:${source}]` : null,
    };
  }

  function buildWranglerConfigPreview({ settings = {} } = {}) {
    const name = settings.cloudflareProject && PAGES_PROJECT_PATTERN.test(settings.cloudflareProject)
      ? settings.cloudflareProject
      : "mln-corporate-showroom";
    return {
      name,
      compatibility_date: "2026-12-01",
      pages_build_output_dir: "./out",
    };
  }

  function buildDeployArgs({ artifactDir, projectName, branch = "main" }) {
    if (!artifactDir || typeof artifactDir !== "string" || /[\0\r\n]/.test(artifactDir) || artifactDir.startsWith("-")) {
      throw new AtlasError("Valid artifact directory is required for Cloudflare Pages deploy command.", 400);
    }
    const validProject = validateProjectName(projectName);
    const validBranch = validateBranchName(branch);
    return ["wrangler", "pages", "deploy", artifactDir, "--project-name", validProject, "--branch", validBranch];
  }

  function interpretResult(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        ok: false,
        targetState: "REMOTE_STATE_UNKNOWN",
        failureKind: "malformed_response",
        reconciliationRequired: true,
        retrySafe: false,
        message: "Empty or malformed Cloudflare Pages CLI output.",
      };
    }
    const deploymentId = raw.deploymentId || raw.id || null;
    if (raw.exitCode === 0 && (deploymentId || raw.url)) {
      return {
        ok: true,
        targetState: "VERIFYING_REMOTE",
        deploymentId: deploymentId || `pages-${Date.now().toString(36)}`,
        versionId: raw.versionId || deploymentId || null,
        url: raw.url || null,
      };
    }
    return {
      ok: false,
      targetState: raw.uncertain ? "REMOTE_STATE_UNKNOWN" : "FAILED",
      failureKind: raw.failureKind || "provider_rejection",
      reconciliationRequired: Boolean(raw.uncertain),
      retrySafe: !raw.uncertain,
      message: redactSecrets(raw.error || "Cloudflare Pages deployment did not complete cleanly."),
    };
  }

  function assertExecutionAllowed(settings = {}) {
    if (settings?.holdingMode === true || settings?.productionEnabled === false) {
      throw new AtlasError(
        "Live Cloudflare Pages deployment is blocked while Pre-Launch Holding Mode is active.",
        403,
      );
    }
    if (typeof exec === "function" && !allowLiveNetwork) return;
    throw new AtlasError(
      "Live external Cloudflare Pages deployment is blocked by Pre-Launch Holding Mode safeguards. Use local simulation or await explicit owner launch authorization.",
      403,
    );
  }

  return {
    id: "cloudflare-pages",
    displayName: "Cloudflare Pages Direct Upload (Pre-Launch Contract)",
    isSimulated: false,
    inspectConfig,
    checkReadiness(status, settings) {
      const cfg = inspectConfig(settings);
      const creds = checkCredentials();
      const blockers = [...cfg.missing];
      if (!creds.present) blockers.push("Scoped Cloudflare API token in workstation environment (ATLAS_CF_API_TOKEN)");
      if (!status?.hasCandidate) blockers.push("Verified local release candidate");
      return { ready: blockers.length === 0, blockers };
    },
    checkCredentials,
    checkCompatibility(health) {
      return evaluateHostingCompatibility(health, { target: "cloudflare-pages" });
    },
    buildWranglerConfigPreview,
    buildDeployArgs,
    interpretResult,
    async initiateDeploy({ artifactDir, candidate, settings = {}, currentApprovedDigest = null, branch = "main" }) {
      assertExecutionAllowed(settings);
      const cfg = inspectConfig(settings);
      const creds = checkCredentials();
      if (!cfg.configured) throw new AtlasError(`Configuration incomplete: ${cfg.missing.join(", ")}`, 400);
      if (!creds.present) throw new AtlasError("Missing Cloudflare API credentials in environment.", 401);
      validateArtifactDir(artifactDir);
      validateCandidateForDeploy(candidate, currentApprovedDigest);
      const argv = buildDeployArgs({ artifactDir, projectName: settings.cloudflareProject, branch });
      try {
        const raw = await exec(argv, { accountId: settings.cloudflareAccount, branch });
        return interpretResult(raw);
      } catch (error) {
        return {
          ok: false,
          targetState: "REMOTE_STATE_UNKNOWN",
          failureKind: "network_failure",
          reconciliationRequired: true,
          retrySafe: false,
          message: redactSecrets(error?.message || "Cloudflare Pages CLI execution interrupted; remote state unknown."),
        };
      }
    },
    async verifyRemote({ settings = {} } = {}) {
      assertExecutionAllowed(settings);
      throw new AtlasError("Live remote verification is deferred until explicit launch authorization.", 403);
    },
    getDeploymentIdentity(deployResult) {
      return {
        deploymentId: deployResult?.deploymentId || null,
        versionId: deployResult?.versionId || null,
        url: deployResult?.url || null,
        simulated: false,
      };
    },
    prepareRollback({ targetDeployment } = {}) {
      return {
        supported: false,
        failureKind: "rollback_unsupported",
        targetDeploymentId: targetDeployment?.deploymentId || null,
        message: "Cloudflare Pages Direct Upload does not support in-place CLI rollback; re-deploy a verified prior release candidate.",
      };
    },
    async executeRollback({ settings = {} } = {}) {
      assertExecutionAllowed(settings);
      return {
        ok: false,
        targetState: "FAILED",
        failureKind: "rollback_unsupported",
        reconciliationRequired: false,
        message: "Cloudflare Pages Direct Upload does not support in-place CLI rollback; re-deploy a verified prior release candidate or roll back in Cloudflare Pages dashboard.",
      };
    },
  };
}
