import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  getWorkstationKeyStatus,
  rotateWorkstationKey,
  signCandidate,
  verifyAttestation,
} from "../studio/attestation.mjs";
import { createBackupService } from "../studio/backup.mjs";
import { startStudio } from "../studio/server.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function runNode(args, opts = {}) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(process.execPath, args, { windowsHide: true, ...opts });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => { stdout += d.toString(); });
    child.stderr?.on("data", (d) => { stderr += d.toString(); });
    child.on("error", rejectRun);
    child.on("close", (code) => resolveRun({ code, stdout, stderr }));
  });
}

test("LEGACY launcher static safety: Launch Content Studio.cmd avoids admin escalation, silent installs, and personal paths", async () => {
  const launcher = await readFile(path.join(root, "Launch Content Studio.cmd"), "utf8");
  const executableLines = launcher
    .split(/\r?\n/u)
    .filter((line) => !/^\s*(?:echo\b|rem\b|::)/iu.test(line))
    .join("\n");
  assert.doesNotMatch(executableLines, /ExecutionPolicy\s+Bypass/iu);
  assert.doesNotMatch(executableLines, /\b(?:runas|Start-Process\s+.*Verb\s+RunAs)\b/iu);
  assert.doesNotMatch(executableLines, /\bnpm\s+(?:install|i|ci)\b/iu);
  assert.doesNotMatch(launcher, /\bRamoel\b|C:\\Users\\/iu);
  assert.match(launcher, /cd\s+\/d\s+"%~dp0"/iu);
  assert.match(launcher, /where\s+node/iu);
  assert.match(launcher, /NODE_MAJOR%\s+LSS\s+24/iu);
  assert.match(launcher, /node_modules\\next\\package\.json/iu);
  assert.match(launcher, /127\.0\.0\.1/u);
});

test("LEGACY portability: Studio starts on empty state directory with spaces and reports port/lock conflicts cleanly", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "mln legacy state "));
  const emptyState = path.join(tempRoot, "atlas state dir");
  const blocker = createServer((_req, res) => res.end("busy"));
  try {
    await new Promise((resolveListen) => blocker.listen(0, "127.0.0.1", resolveListen));
    const busyPort = blocker.address().port;

    const portConflict = await runNode([path.join(root, "studio/server.mjs")], {
      cwd: root,
      env: { ...process.env, MLN_ATLAS_STATE: emptyState, MLN_STUDIO_PORT: String(busyPort) },
    });
    assert.equal(portConflict.code, 1);
    assert.match(portConflict.stderr, /already in use/iu);

    const studio = await startStudio({ root, state: emptyState });
    try {
      assert.match(studio.origin, /^http:\/\/127\.0\.0\.1:\d+$/u);
      const lockConflict = await runNode([path.join(root, "studio/server.mjs")], {
        cwd: root,
        env: { ...process.env, MLN_ATLAS_STATE: emptyState },
      });
      assert.equal(lockConflict.code, 1);
      assert.match(lockConflict.stderr, /Close the other Content Studio window/iu);
    } finally {
      await studio.close();
    }
  } finally {
    await new Promise((resolveClose) => blocker.close(resolveClose));
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("LEGACY Ed25519 custody: key rotation fails closed on historical key mismatch, corrupted keys, and substituted anchors", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "mln-legacy-keys-"));
  const prodDir = path.join(tempRoot, "production");
  const candDir = path.join(prodDir, "candidates", "cand-legacy-test-1");
  await mkdir(candDir, { recursive: true });
  try {
    const before = await getWorkstationKeyStatus(prodDir);
    assert.equal(before.initialized, false);

    const manifest = {
      candidateId: "cand-legacy-test-1",
      createdAt: "2026-12-15T00:00:00.000Z",
      mode: "preview",
      origin: "https://example.invalid",
      approvedContentDigest: createHash("sha256").update("approved-v1").digest("hex"),
      artifactDigest: createHash("sha256").update("artifact-v1").digest("hex"),
      files: [{ name: "index.html", bytes: 512, sha256: createHash("sha256").update("<html/>").digest("hex") }],
    };

    await signCandidate({ prodDir, candDir, manifest });
    const ver1 = await verifyAttestation({ prodDir, candDir, manifest, requireAttestation: true });
    assert.equal(ver1.verified, true);
    assert.equal(ver1.status, "verified");

    const rotation = await rotateWorkstationKey(prodDir, { reason: "Custody test rotation" });
    assert.notEqual(rotation.previousKeyId, rotation.newKeyId);

    const ver1AfterRot = await verifyAttestation({ prodDir, candDir, manifest, requireAttestation: true });
    assert.equal(ver1AfterRot.verified, false);
    assert.equal(ver1AfterRot.status, "key_mismatch");

    const candDir2 = path.join(prodDir, "candidates", "cand-legacy-test-2");
    await mkdir(candDir2, { recursive: true });
    const manifest2 = { ...manifest, candidateId: "cand-legacy-test-2" };
    await signCandidate({ prodDir, candDir: candDir2, manifest: manifest2 });
    const ver2 = await verifyAttestation({ prodDir, candDir: candDir2, manifest: manifest2, requireAttestation: true });
    assert.equal(ver2.verified, true);
    assert.equal(ver2.status, "verified");

    const attPath2 = path.join(candDir2, "attestation.json");
    const savedAtt2 = await readFile(attPath2, "utf8");
    await writeFile(attPath2, JSON.stringify({ ...JSON.parse(savedAtt2), keyId: "ffffffffffffffff" }, null, 2));
    const forgedVer = await verifyAttestation({ prodDir, candDir: candDir2, manifest: manifest2, requireAttestation: true });
    assert.equal(forgedVer.verified, false);
    await writeFile(attPath2, savedAtt2);

    const pubPath = path.join(prodDir, "keys", "workstation-ed25519.pub.pem");
    await writeFile(pubPath, "-----BEGIN PUBLIC KEY-----\nCORRUPT\n-----END PUBLIC KEY-----\n");
    let corruptRejected = false;
    try {
      const res = await verifyAttestation({ prodDir, candDir: candDir2, manifest: manifest2, requireAttestation: true });
      corruptRejected = !res.verified;
    } catch {
      corruptRejected = true;
    }
    assert.equal(corruptRejected, true, "Corrupted public key material must fail closed");
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("LEGACY continuity: restored non-Git workspace can create and verify encrypted backups without .git metadata", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "mln-legacy-nongit-"));
  const nonGitDir = path.join(tempRoot, "Non Git Workspace");
  const stateDir = path.join(nonGitDir, ".atlas");
  const archiveDir = path.join(tempRoot, "archives");
  await mkdir(path.join(nonGitDir, "src/content"), { recursive: true });
  await mkdir(stateDir, { recursive: true });
  await mkdir(archiveDir, { recursive: true });
  try {
    await writeFile(path.join(nonGitDir, "package.json"), JSON.stringify({ name: "mln-fixture" }));
    await writeFile(path.join(nonGitDir, "src/content/approved.json"), JSON.stringify({ schemaVersion: 1 }));
    await writeFile(path.join(stateDir, "config.json"), JSON.stringify({ holdingMode: true }));
    const backupSvc = createBackupService({ root: nonGitDir, state: stateDir, archiveDirectory: archiveDir });
    const created = await backupSvc.create({ kind: "backup", password: "NonGit-Backup-Password-2026!" });
    assert.match(created.name, /^atlas-backup-.*\.atlas$/u);
    const verified = await backupSvc.verify({ name: created.name, password: "NonGit-Backup-Password-2026!" });
    assert.ok(verified.verifiedAt);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});
