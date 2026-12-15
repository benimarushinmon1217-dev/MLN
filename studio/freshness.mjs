import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { contentPath, digest, git, json, readJson } from "./core.mjs";

async function tryGit(root, args) {
  try {
    return (await git(root, args)).stdout.trim();
  } catch {
    return null;
  }
}

export async function inspectWorkspaceFreshness({
  root,
  state,
  productionBridge = null,
  allowFetch = false,
} = {}) {
  const checkedAt = new Date().toISOString();
  if (allowFetch) {
    await tryGit(root, ["fetch", "origin"]);
  }

  const currentCommit = await tryGit(root, ["rev-parse", "HEAD"]);
  const currentBranch = await tryGit(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const originMainCommit = await tryGit(root, ["rev-parse", "origin/main"]);
  const mergeBaseCommit = currentCommit && originMainCommit
    ? await tryGit(root, ["merge-base", "HEAD", "origin/main"])
    : null;

  const hasGit = Boolean(currentCommit);
  const behindRaw = currentCommit && originMainCommit
    ? await tryGit(root, ["rev-list", "--count", "HEAD..origin/main"])
    : null;
  const aheadRaw = currentCommit && originMainCommit
    ? await tryGit(root, ["rev-list", "--count", "origin/main..HEAD"])
    : null;

  const behindCount = behindRaw !== null ? Number.parseInt(behindRaw, 10) : null;
  const aheadCount = aheadRaw !== null ? Number.parseInt(aheadRaw, 10) : null;

  let syncStatus = "unknown";
  if (hasGit && originMainCommit && Number.isInteger(behindCount) && Number.isInteger(aheadCount)) {
    if (behindCount === 0 && aheadCount === 0) syncStatus = "current";
    else if (behindCount > 0 && aheadCount === 0) syncStatus = "behind";
    else if (behindCount === 0 && aheadCount > 0) syncStatus = "ahead";
    else syncStatus = "diverged";
  }

  const approvedFile = path.join(root, contentPath);
  let approvedContentDigest = null;
  let approvedMtimeMs = null;
  if (existsSync(approvedFile)) {
    try {
      const parsed = await readJson(approvedFile);
      approvedContentDigest = digest(json(parsed));
      approvedMtimeMs = statSync(approvedFile).mtimeMs;
    } catch {
      approvedContentDigest = createHash("sha256").update(readFileSync(approvedFile)).digest("hex");
      approvedMtimeMs = statSync(approvedFile).mtimeMs;
    }
  }

  const outIndex = path.join(root, "out", "index.html");
  const outHeaders = path.join(root, "out", "_headers");
  const previewMetaPath = state ? path.join(state, "preview-build.json") : null;
  const previewMeta = previewMetaPath && existsSync(previewMetaPath)
    ? await readJson(previewMetaPath, null).catch(() => null)
    : null;

  const outExists = existsSync(outIndex);
  const outMtimeMs = outExists ? statSync(outIndex).mtimeMs : null;
  let outMode = null;
  if (existsSync(outHeaders)) {
    const hdr = readFileSync(outHeaders, "utf8");
    outMode = /X-Robots-Tag:\s*noindex/i.test(hdr) ? "preview" : "release";
  }

  const staleRelativeToApproved = Boolean(
    outExists && approvedMtimeMs !== null && outMtimeMs !== null && approvedMtimeMs > outMtimeMs + 1000,
  );
  const staleRelativeToMeta = Boolean(
    outExists && previewMeta && (
      (previewMeta.approvedContentDigest && approvedContentDigest && previewMeta.approvedContentDigest !== approvedContentDigest)
      || (previewMeta.gitHead && currentCommit && previewMeta.gitHead !== currentCommit)
    ),
  );
  const previewRequiresRebuild = !outExists || staleRelativeToApproved || staleRelativeToMeta;

  let bridgeStatus = null;
  if (productionBridge) {
    try {
      bridgeStatus = await productionBridge.getStatus();
    } catch {
      bridgeStatus = null;
    }
  }

  const latestCandidate = bridgeStatus?.candidates?.[0] ?? null;
  const releaseCandidateFreshness = {
    hasCandidate: Boolean(latestCandidate),
    candidateId: latestCandidate?.candidateId ?? null,
    candidateCurrent: Boolean(bridgeStatus?.approvedVsDeployed?.candidateCurrent),
    candidateVerified: Boolean(bridgeStatus?.approvedVsDeployed?.candidateVerified),
    stale: Boolean(latestCandidate?.stale),
  };

  return {
    checkedAt,
    hasGit,
    currentBranch,
    currentCommit,
    originMainCommit,
    mergeBaseCommit,
    behindCount,
    aheadCount,
    syncStatus,
    approvedContentDigest,
    previewBuild: {
      exists: outExists,
      mode: outMode,
      builtAt: outMtimeMs ? new Date(outMtimeMs).toISOString() : null,
      staleRelativeToApproved,
      staleRelativeToMeta,
      requiresRebuild: previewRequiresRebuild,
      identity: outExists
        ? `${outMode || "unknown"}@${outMtimeMs ? new Date(outMtimeMs).toISOString() : "unknown"}`
        : null,
    },
    releaseCandidateFreshness,
    staleEngineering: syncStatus === "behind" || syncStatus === "diverged",
  };
}
