import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { inspectWorkspaceFreshness } from "../studio/freshness.mjs";
import { runUpdateWorkflow } from "../studio/update-workflow.mjs";
import { saveJson } from "../studio/core.mjs";

function gitSync(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

function sha256(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

test("inspectWorkspaceFreshness handles non-Git directory cleanly and detects stale preview relative to approved.json", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-fresh-nongit-"));
  try {
    const root = path.join(tmp, "ws");
    const state = path.join(root, ".atlas");
    mkdirSync(path.join(root, "src", "content"), { recursive: true });
    mkdirSync(path.join(root, "out"), { recursive: true });
    mkdirSync(state, { recursive: true });

    const approvedPath = path.join(root, "src", "content", "approved.json");
    writeFileSync(approvedPath, JSON.stringify({ company: { name: "MLN" } }));
    const outIndex = path.join(root, "out", "index.html");
    writeFileSync(outIndex, "<html></html>");
    writeFileSync(path.join(root, "out", "_headers"), "/*\n  X-Robots-Tag: noindex\n");

    const past = new Date(Date.now() - 60_000);
    utimesSync(outIndex, past, past);

    const res = await inspectWorkspaceFreshness({ root, state, allowFetch: false });
    assert.equal(res.hasGit, false);
    assert.equal(res.syncStatus, "unknown");
    assert.equal(res.previewBuild.exists, true);
    assert.equal(res.previewBuild.mode, "preview");
    assert.equal(res.previewBuild.staleRelativeToApproved, true);
    assert.equal(res.previewBuild.requiresRebuild, true);
    assert.ok(res.approvedContentDigest);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("runUpdateWorkflow detects behind origin/main, blocks without backup, and preserves owner files + private state on apply", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-upd-wf-"));
  try {
    const remote = path.join(tmp, "remote.git");
    const seed = path.join(tmp, "seed");
    const operator = path.join(tmp, "operator");
    mkdirSync(remote, { recursive: true });
    gitSync(remote, ["init", "--bare", "--initial-branch=main"]);

    gitSync(tmp, ["clone", remote, seed]);
    gitSync(seed, ["config", "user.email", "eng@example.com"]);
    gitSync(seed, ["config", "user.name", "MLN Eng"]);

    // Seed minimal valid schema-compatible repo
    cpSync(path.join(process.cwd(), "src"), path.join(seed, "src"), { recursive: true });
    cpSync(path.join(process.cwd(), "public"), path.join(seed, "public"), { recursive: true });
    cpSync(path.join(process.cwd(), "scripts"), path.join(seed, "scripts"), { recursive: true });
    cpSync(path.join(process.cwd(), "studio"), path.join(seed, "studio"), { recursive: true });
    cpSync(path.join(process.cwd(), "package.json"), path.join(seed, "package.json"));
    writeFileSync(path.join(seed, "README.md"), "v1\n");
    gitSync(seed, ["add", "."]);
    gitSync(seed, ["commit", "-m", "v1"]);
    gitSync(seed, ["push", "-u", "origin", "main"]);

    // Clone operator workspace at v1
    gitSync(tmp, ["clone", remote, operator]);
    gitSync(operator, ["config", "user.email", "op@example.com"]);
    gitSync(operator, ["config", "user.name", "MLN Operator"]);

    // Advance origin/main to v2 (engineering-only change)
    writeFileSync(path.join(seed, "README.md"), "v2\n");
    gitSync(seed, ["add", "README.md"]);
    gitSync(seed, ["commit", "-m", "v2"]);
    gitSync(seed, ["push", "origin", "main"]);

    // Add uncommitted owner artwork + private .atlas/draft.json in operator workspace
    const ownerImg = path.join(operator, "public", "images", "voltshield-carton-reference.png");
    writeFileSync(ownerImg, "synthetic-owner-png-bytes");
    const ownerHashBefore = sha256(ownerImg);

    const state = path.join(operator, ".atlas");
    mkdirSync(state, { recursive: true });
    const draftPath = path.join(state, "draft.json");
    await saveJson(draftPath, { schemaVersion: 1, baseDigest: "abc", decisions: {}, savedAt: new Date().toISOString() });
    const draftHashBefore = sha256(draftPath);

    // 1. Dry-run detects behind=1 and ownerControlledPresent>=1
    const dry = await runUpdateWorkflow({ root: operator, state, apply: false, fetch: true });
    assert.equal(dry.ok, true);
    assert.equal(dry.applied, false);
    assert.equal(dry.plan.syncStatus, "behind");
    assert.equal(dry.plan.behindCount, 1);
    assert.ok(dry.plan.ownerControlledPresent >= 1);
    assert.ok(dry.plan.rollbackInstructions.length >= 3);

    // 2. Apply without backup password/existing backup fails closed
    await assert.rejects(
      () => runUpdateWorkflow({ root: operator, state, apply: true, fetch: true, skipChecks: true }),
      /Encrypted backup prerequisite missing/i,
    );

    // 3. Apply with backup password succeeds, creates encrypted backup, fast-forwards to v2, and preserves owner+draft hashes
    const applied = await runUpdateWorkflow({
      root: operator,
      state,
      apply: true,
      fetch: true,
      backupPassword: "update-workflow-passphrase-2026!",
      skipChecks: true,
    });
    assert.equal(applied.ok, true);
    assert.equal(applied.applied, true);
    assert.ok(applied.backupCreated?.name);
    assert.equal(applied.freshnessAfter.syncStatus, "current");
    assert.equal(applied.freshnessAfter.currentCommit, applied.freshnessAfter.originMainCommit);
    assert.equal(sha256(ownerImg), ownerHashBefore);
    assert.equal(sha256(draftPath), draftHashBefore);
    assert.equal(readFileSync(path.join(operator, "README.md"), "utf8").trim(), "v2");
    assert.ok(existsSync(path.join(state, "backups", applied.backupCreated.name)));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
