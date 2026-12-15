import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent } from "../src/content/schema.mjs";
import { createBackupService } from "./backup.mjs";
import { cleanLog, command, contentPath, git, lockState, readJson } from "./core.mjs";
import { inspectWorkspaceFreshness } from "./freshness.mjs";

export const OWNER_CONTROLLED_PATHS = Object.freeze([
  "src/content/approved.json",
  "public/images/jhonna-manimtim-exec.webp",
  "public/images/leomar-briones-exec.webp",
  "public/images/voltshield-carton-reference.png",
  "public/images/voltshield-device-30-view.webp",
  "public/images/voltshield-device-60-view.webp",
  "public/images/voltshield-device-120-view.webp",
  "public/images/voltshield-package-front-concept.webp",
  "public/images/voltshield-package-hanger-tab.webp",
  "public/images/voltshield-package-window-unit.webp",
]);

function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function parseGitStatus(statusText) {
  const modifiedTracked = [];
  const untracked = [];
  for (const line of statusText.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const code = line.slice(0, 2);
    const rel = line.slice(3).trim().replaceAll("\\", "/");
    if (code === "??") untracked.push(rel);
    else modifiedTracked.push(rel);
  }
  return { modifiedTracked, untracked };
}

export async function runUpdateWorkflow({
  root,
  state,
  apply = false,
  fetch = true,
  backupPassword = null,
  backupDestination = null,
  skipChecks = false,
  checkRunner = null,
} = {}) {
  const ownerSet = new Set(OWNER_CONTROLLED_PATHS);
  const freshnessBefore = await inspectWorkspaceFreshness({ root, state, allowFetch: fetch });

  if (!freshnessBefore.hasGit || !freshnessBefore.originMainCommit) {
    throw new Error("Git repository or origin/main reference is unavailable for update inspection.");
  }

  const statusText = (await git(root, ["status", "--short", "--untracked-files=normal"])).stdout;
  const { modifiedTracked } = parseGitStatus(statusText);

  const ownerPresent = OWNER_CONTROLLED_PATHS.filter((rel) => existsSync(path.join(root, rel)));
  const ownerHashesBefore = Object.fromEntries(
    ownerPresent.map((rel) => [rel, sha256File(path.join(root, rel))]),
  );

  const nonOwnerModifiedTracked = modifiedTracked.filter((rel) => !ownerSet.has(rel));
  const incomingFilesRaw = freshnessBefore.behindCount > 0
    ? (await git(root, ["diff", "--name-only", "HEAD..origin/main"])).stdout.trim()
    : "";
  const incomingFiles = incomingFilesRaw ? incomingFilesRaw.split(/\r?\n/).filter(Boolean) : [];
  const overlappingTracked = nonOwnerModifiedTracked.filter((rel) => incomingFiles.includes(rel));
  const ownerOverlap = modifiedTracked.filter((rel) => ownerSet.has(rel) && incomingFiles.includes(rel));

  const draftFile = path.join(state, "draft.json");
  const draftHashBefore = existsSync(draftFile) ? sha256File(draftFile) : null;

  const backupSvc = createBackupService({ root, state, archiveDirectory: backupDestination || undefined });
  const existingBackups = await backupSvc.list().catch(() => []);

  const rollbackInstructions = [
    "1. Do not run destructive git commands (git reset --hard or git clean).",
    "2. To restore the pre-update workspace and private .atlas/ state into a recovery directory, run:",
    "   node studio/backup.mjs restore <archiveName> <recoveryDir> RESTORE",
    "3. Inspect restored SHA-256 hashes for src/content/approved.json and .atlas/draft.json before resuming operations.",
  ];

  const plan = {
    mode: apply ? "apply" : "dry-run",
    root,
    currentBranch: freshnessBefore.currentBranch,
    currentCommit: freshnessBefore.currentCommit,
    originMainCommit: freshnessBefore.originMainCommit,
    syncStatus: freshnessBefore.syncStatus,
    behindCount: freshnessBefore.behindCount,
    aheadCount: freshnessBefore.aheadCount,
    ownerControlledPresent: ownerPresent.length,
    nonOwnerModifiedTracked,
    overlappingTracked,
    ownerOverlap,
    privateDraftPresent: Boolean(draftHashBefore),
    existingBackupCount: existingBackups.length,
    canFastForwardCleanly:
      freshnessBefore.aheadCount === 0
      && nonOwnerModifiedTracked.length === 0
      && ownerOverlap.length === 0,
    blockers: [],
    rollbackInstructions,
  };

  if (freshnessBefore.syncStatus === "diverged") {
    plan.blockers.push("Local branch has diverged from origin/main; manual reconciliation required.");
  }
  if (overlappingTracked.length > 0) {
    plan.blockers.push(
      `Local workspace has ${overlappingTracked.length} uncommitted modified tracked file(s) overlapping origin/main updates: ${overlappingTracked.slice(0, 8).join(", ")}.`,
    );
  }
  if (ownerOverlap.length > 0) {
    plan.blockers.push(
      `origin/main modifies owner-controlled path(s) (${ownerOverlap.join(", ")}); resolve preservation explicitly before merge.`,
    );
  }
  if (apply && !backupPassword && existingBackups.length === 0) {
    plan.blockers.push("Encrypted backup prerequisite missing: provide --backup-password or create a verified encrypted backup first.");
  }

  if (!apply) {
    return {
      ok: plan.blockers.length === 0,
      applied: false,
      plan,
      freshnessBefore,
      freshnessAfter: freshnessBefore,
    };
  }

  if (plan.blockers.length > 0) {
    throw new Error(`Engineering update blocked:\n- ${plan.blockers.join("\n- ")}`);
  }

  let backupCreated = null;
  if (backupPassword) {
    backupCreated = await backupSvc.create({ kind: "backup", password: backupPassword });
  }

  await git(root, ["merge", "--ff-only", "origin/main"]);

  for (const [rel, beforeHash] of Object.entries(ownerHashesBefore)) {
    const afterHash = sha256File(path.join(root, rel));
    if (afterHash !== beforeHash) {
      throw new Error(`Owner-controlled file changed unexpectedly during update: ${rel}`);
    }
  }
  if (draftHashBefore && sha256File(draftFile) !== draftHashBefore) {
    throw new Error("Private .atlas/draft.json changed unexpectedly during update.");
  }

  const approvedPath = path.join(root, contentPath);
  if (existsSync(approvedPath)) {
    const approved = await readJson(approvedPath);
    const errors = validateContent(approved);
    if (errors.length > 0) {
      throw new Error(`Approved content schema validation failed after update: ${errors[0]}`);
    }
  }

  let checksPassed = true;
  if (!skipChecks) {
    if (typeof checkRunner === "function") {
      await checkRunner({ root, state });
    } else {
      const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
      await command(npmBin, ["run", "lint"], { cwd: root, timeout: 120_000 });
      await command(npmBin, ["run", "typecheck"], { cwd: root, timeout: 120_000 });
    }
  }

  const freshnessAfter = await inspectWorkspaceFreshness({ root, state, allowFetch: false });
  if (freshnessAfter.currentCommit !== freshnessBefore.originMainCommit) {
    checksPassed = false;
  }

  return {
    ok: checksPassed,
    applied: true,
    backupCreated,
    plan,
    freshnessBefore,
    freshnessAfter,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const noFetch = args.includes("--no-fetch");
  const skipChecks = args.includes("--skip-checks");
  const rootArgIdx = args.indexOf("--root");
  const root = rootArgIdx !== -1 && args[rootArgIdx + 1] ? path.resolve(args[rootArgIdx + 1]) : process.cwd();
  const state = path.join(root, ".atlas");
  const releaseLock = await lockState(state).catch(() => async () => {});
  try {
    const result = await runUpdateWorkflow({
      root,
      state,
      apply,
      fetch: !noFetch,
      backupPassword: process.env.ATLAS_BACKUP_PASSWORD || null,
      skipChecks,
    });
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok && apply) process.exitCode = 1;
  } catch (error) {
    console.error(cleanLog(error.message));
    process.exitCode = 1;
  } finally {
    await releaseLock();
  }
}
