import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { contentPath, digest, saveJson } from "../studio/core.mjs";
import { createMediaLifecycle } from "../studio/media-lifecycle.mjs";
import { startStudio } from "../studio/server.mjs";

const idA = "a".repeat(64);
const idB = "b".repeat(64);
const idC = "c".repeat(64);
const idD = "d".repeat(64);
const idE = "e".repeat(64);
const idF = "f".repeat(64);
const id1 = "1".repeat(64);

function minimalContent(overrides = {}) {
  return {
    schemaVersion: 1,
    company: { name: "Fixture Co" },
    navigation: [],
    homepage: {},
    aboutPage: {},
    contactPage: {},
    productsPage: {},
    servicesPage: {},
    bulletinPage: {},
    settings: {},
    products: [],
    services: [],
    bulletins: [],
    resources: [],
    ...overrides,
  };
}

async function setupWorkspace(t, { withPublicMedia = true } = {}) {
  const base = await mkdtemp(path.join(os.tmpdir(), "atlas-lifecycle-test-"));
  t.after(() => rm(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(base, "repo");
  const state = path.join(root, ".atlas");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await mkdir(path.join(root, "public"), { recursive: true });
  if (withPublicMedia) await mkdir(path.join(root, "public", "media"), { recursive: true });
  await mkdir(state, { recursive: true });
  await saveJson(path.join(root, contentPath), minimalContent());
  return { base, root, state };
}

async function writeSyntheticMedia(root, filename, body = `synthetic-${filename}`) {
  const rel = `public/media/${filename}`;
  const full = path.join(root, rel);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, body, "utf8");
  return { rel, full, bytes: Buffer.byteLength(body), sha256: digest(body) };
}

test("audit classifies referenced, derivatives, all protected sources, orphans, unknown entries, and fails closed", async (t) => {
  const { root, state } = await setupWorkspace(t);

  // Create synthetic files for each classification
  const refWeb = await writeSyntheticMedia(root, `${idA}.webp`, "ref-web");
  const refSm = await writeSyntheticMedia(root, `${idA}-sm.webp`, "ref-sm");
  await writeSyntheticMedia(root, `${idB}.webp`, "draft-protected");
  await writeSyntheticMedia(root, `${idC}.webp`, "checkpoint-protected");
  await writeSyntheticMedia(root, `${idD}.pdf`, "backup-protected-pdf");
  await writeSyntheticMedia(root, `${idE}.mp4`, "schedule-release-protected-mp4");
  const orphanWeb = await writeSyntheticMedia(root, `${idF}.webp`, "orphan-web");
  const orphanThumb = await writeSyntheticMedia(root, `${idF}-thumb.webp`, "orphan-thumb");
  const nonManaged = await writeSyntheticMedia(root, "stray-note.txt", "non-managed");
  await mkdir(path.join(root, "public", "media", "unexpected-subdir"));

  // Approved references main web variant of idA (idA-sm must inherit protection) + a missing asset id1
  await saveJson(
    path.join(root, contentPath),
    minimalContent({
      products: [{ id: "p1", image: { src: `/media/${idA}.webp` } }],
      resources: [{ id: "r-missing", file: `/media/${id1}.pdf` }],
    }),
  );

  // Active draft protects idB
  await saveJson(path.join(state, "draft.json"), {
    version: 1,
    revision: 1,
    baseDigest: "abc",
    base: minimalContent(),
    content: minimalContent({ bulletins: [{ id: "b1", image: { src: `/media/${idB}.webp` } }] }),
    decisions: {},
  });

  // Draft checkpoint protects idC
  await saveJson(path.join(state, "draft-checkpoints", "autosave-1.json"), {
    version: 1,
    revision: 1,
    content: minimalContent({ services: [{ id: "s1", image: { src: `/media/${idC}.webp` } }] }),
  });

  // Local backup protects idD
  await saveJson(path.join(state, "local-source-backups", "backup-1.json"), {
    createdAt: "2026-12-14T00:00:00.000Z",
    content: minimalContent({ resources: [{ id: "res1", file: `/media/${idD}.pdf` }] }),
  });

  // Release + active schedule protect idE
  const releaseId = "0123456789abcdef";
  await saveJson(path.join(state, "releases", releaseId, "private.json"), {
    candidate: minimalContent({ homepage: { video: { src: `/media/${idE}.mp4`, poster: `/media/${idA}.webp`, label: "Scheduled video" } } }),
  });
  await saveJson(path.join(state, "schedules.json"), [
    { id: "sched-1", releaseId, state: "scheduled", when: "2099-01-01T00:00:00.000Z" },
  ]);

  const lifecycle = createMediaLifecycle({ root, state });
  const first = await lifecycle.audit();
  const second = await lifecycle.audit();

  // Deterministic auditId & read-only check (no trash directory created)
  assert.equal(first.auditId, second.auditId);
  assert.equal(first.readOnly, true);
  await assert.rejects(access(path.join(state, "trash")), { code: "ENOENT" });

  assert.equal(first.blockingErrors.length, 0);
  assert.equal(first.missingReferencedFiles.length, 1);
  assert.equal(first.missingReferencedFiles[0].path, `public/media/${id1}.pdf`);

  const byPath = new Map(first.items.map((item) => [item.path, item]));
  assert.equal(byPath.get(refWeb.rel).classification, "referenced");
  assert.equal(byPath.get(refSm.rel).classification, "referenced");
  assert.deepEqual(byPath.get(refWeb.rel).derivatives, [refSm.rel]);

  assert.equal(byPath.get(`public/media/${idB}.webp`).classification, "protected");
  assert.equal(byPath.get(`public/media/${idC}.webp`).classification, "protected");
  assert.equal(byPath.get(`public/media/${idD}.pdf`).classification, "protected");
  assert.equal(byPath.get(`public/media/${idE}.mp4`).classification, "protected");

  assert.equal(byPath.get(orphanWeb.rel).classification, "orphan");
  assert.equal(byPath.get(orphanWeb.rel).eligibleForQuarantine, true);
  assert.equal(byPath.get(orphanThumb.rel).eligibleForQuarantine, true);

  assert.equal(byPath.get(nonManaged.rel).classification, "unknown");
  assert.equal(byPath.get(nonManaged.rel).eligibleForQuarantine, false);
  assert.equal(byPath.get("public/media/unexpected-subdir").classification, "unknown");

  assert.equal(first.counts.referenced, 2);
  assert.equal(first.counts.protected, 4);
  assert.equal(first.counts.orphan, 2);
  assert.equal(first.counts.unknown, 2);
  assert.equal(first.counts.total, 10);
  assert.equal(first.bytes.orphan, orphanWeb.bytes + orphanThumb.bytes);

  // Corrupt draft triggers fail-closed: previously orphan files become unknown & blocked
  await writeFile(path.join(state, "draft.json"), "{corrupt-json", "utf8");
  const blocked = await lifecycle.audit();
  assert.ok(blocked.blockingErrors.some((e) => e.source === "draft"));
  assert.equal(blocked.canQuarantine, false);
  const blockedByPath = new Map(blocked.items.map((item) => [item.path, item]));
  assert.equal(blockedByPath.get(orphanWeb.rel).classification, "unknown");
  assert.equal(blockedByPath.get(orphanWeb.rel).eligibleForQuarantine, false);
  // Approved-proven items stay referenced while orphans fail closed
  assert.equal(blockedByPath.get(refWeb.rel).classification, "referenced");
});

test("audit handles missing/empty public/media/ cleanly and fails closed on corrupt approved content or linked dir", async (t) => {
  const emptyWs = await setupWorkspace(t, { withPublicMedia: false });
  const emptyAudit = await createMediaLifecycle(emptyWs).audit();
  assert.equal(emptyAudit.counts.total, 0);
  assert.equal(emptyAudit.blockingErrors.length, 0);

  // Corrupt approved.json blocks everything
  await writeFile(path.join(emptyWs.root, contentPath), "{bad", "utf8");
  const corruptAudit = await createMediaLifecycle(emptyWs).audit();
  assert.ok(corruptAudit.blockingErrors.some((e) => e.source === "approved"));
  assert.equal(corruptAudit.canQuarantine, false);

  // Symlink / junction check on public/media
  const linkWs = await setupWorkspace(t, { withPublicMedia: false });
  const targetDir = path.join(linkWs.base, "outside");
  await mkdir(targetDir);
  let linked = false;
  try {
    await symlink(targetDir, path.join(linkWs.root, "public", "media"), "junction");
    linked = true;
  } catch {
    // Platform denied link creation
  }
  if (linked) {
    const linkAudit = await createMediaLifecycle(linkWs).audit();
    assert.ok(linkAudit.blockingErrors.some((e) => e.source === "public/media"));
    assert.equal(linkAudit.canQuarantine, false);
  }
});

test("quarantine enforces validation, staleness, integrity, partial-failure rollback, and restores safely", async (t) => {
  const { root, state } = await setupWorkspace(t);
  const ref = await writeSyntheticMedia(root, `${idA}.webp`, "approved-art");
  const draftPic = await writeSyntheticMedia(root, `${idB}.webp`, "draft-art");
  const o1 = await writeSyntheticMedia(root, `${idF}.webp`, "orphan-one-bytes");
  const o2 = await writeSyntheticMedia(root, `${idF}-sm.webp`, "orphan-two-bytes");

  await saveJson(
    path.join(root, contentPath),
    minimalContent({ products: [{ id: "p1", image: { src: `/media/${idA}.webp` } }] }),
  );
  await saveJson(path.join(state, "draft.json"), {
    version: 1,
    revision: 0,
    baseDigest: "x",
    base: minimalContent(),
    content: minimalContent({ products: [{ id: "p1", image: { src: `/media/${idB}.webp` } }] }),
    decisions: {},
  });

  const lifecycle = createMediaLifecycle({ root, state });
  const audit = await lifecycle.audit();

  // Reject wrong confirmation, duplicates, path traversal, referenced, protected
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit.auditId, paths: [o1.rel], confirmation: "WRONG" }),
    /PRUNE 1 FILES/,
  );
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit.auditId, paths: [o1.rel, o1.rel], confirmation: "PRUNE 2 FILES" }),
    /Duplicate/,
  );
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit.auditId, paths: ["public/media/../secret.webp"], confirmation: "PRUNE 1 FILES" }),
    /Invalid media path/,
  );
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit.auditId, paths: [ref.rel], confirmation: "PRUNE 1 FILES" }),
    /referenced/i,
  );
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit.auditId, paths: [draftPic.rel], confirmation: "PRUNE 1 FILES" }),
    /protected/i,
  );

  // Stale audit rejected when file contents change after audit
  await writeFile(o1.full, "mutated-orphan-one", "utf8");
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit.auditId, paths: [o1.rel], confirmation: "PRUNE 1 FILES" }),
    /stale/i,
  );

  // Fresh audit after mutation, then simulate newly added reference before quarantine -> stale rejected
  const audit2 = await lifecycle.audit();
  await saveJson(
    path.join(root, contentPath),
    minimalContent({ products: [{ id: "p1", image: { src: `/media/${idA}.webp` } }, { id: "p2", image: { src: `/media/${idF}.webp` } }] }),
  );
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit2.auditId, paths: [o1.rel], confirmation: "PRUNE 1 FILES" }),
    /stale/i,
  );

  // Remove new ref so o1 & o2 are orphans again, test partial failure rollback hook on 2nd file
  await saveJson(
    path.join(root, contentPath),
    minimalContent({ products: [{ id: "p1", image: { src: `/media/${idA}.webp` } }] }),
  );
  const audit3 = await lifecycle.audit();
  const hooked = createMediaLifecycle({
    root,
    state,
    quarantineTestHook: ({ index }) => {
      if (index === 1) throw new Error("Simulated disk write fault on second item");
    },
  });
  await assert.rejects(
    hooked.quarantine({ auditId: audit3.auditId, paths: [o1.rel, o2.rel], confirmation: "PRUNE 2 FILES" }),
    /restored cleanly/i,
  );
  // Confirm o1 was rolled back cleanly to public/media/ with original hash
  assert.equal(digest(await readFile(o1.full)), digest("mutated-orphan-one"));

  // Authorized quarantine of o1 + o2
  const batch = await lifecycle.quarantine({
    auditId: audit3.auditId,
    paths: [o1.rel, o2.rel],
    confirmation: "PRUNE 2 FILES",
  });
  assert.equal(batch.schemaVersion, 2);
  assert.equal(batch.status, "quarantined");
  assert.equal(batch.totalFiles, 2);
  await assert.rejects(access(o1.full), { code: "ENOENT" });
  await assert.rejects(access(o2.full), { code: "ENOENT" });

  // Concurrent conflict check: re-using audit3 fails as stale
  await assert.rejects(
    lifecycle.quarantine({ auditId: audit3.auditId, paths: [o1.rel], confirmation: "PRUNE 1 FILES" }),
    /stale/i,
  );

  // Restoration checks: wrong confirmation & path traversal rejected
  await assert.rejects(
    lifecycle.restore({ batchId: batch.batchId, confirmation: "WRONG" }),
    new RegExp(`RESTORE ${batch.batchId}`),
  );
  await assert.rejects(
    lifecycle.restore({ batchId: batch.batchId, paths: ["public/media/../bad.webp"], confirmation: `RESTORE ${batch.batchId}` }),
    /Invalid restore destination path/,
  );

  // Partial restore of o1 only
  const partRes = await lifecycle.restore({
    batchId: batch.batchId,
    paths: [o1.rel],
    confirmation: `RESTORE ${batch.batchId}`,
  });
  assert.deepEqual(partRes.restored, [o1.rel]);
  assert.equal(partRes.status, "partially_restored");
  assert.equal(digest(await readFile(o1.full)), digest("mutated-orphan-one"));

  // Collision test on o2: write conflicting file at o2.rel -> rejected without overwriting
  await writeFile(o2.full, "conflicting-new-bytes", "utf8");
  await assert.rejects(
    lifecycle.restore({ batchId: batch.batchId, paths: [o2.rel], confirmation: `RESTORE ${batch.batchId}` }),
    /collision/i,
  );
  assert.equal(await readFile(o2.full, "utf8"), "conflicting-new-bytes");

  // Unlink conflicting file, then full batch restore skips identical o1 cleanly and restores o2
  await rm(o2.full);
  const fullRes = await lifecycle.restore({
    batchId: batch.batchId,
    confirmation: `RESTORE ${batch.batchId}`,
  });
  assert.deepEqual(fullRes.identicalSkipped, [o1.rel]);
  assert.deepEqual(fullRes.restored, [o2.rel]);
  assert.equal(fullRes.status, "restored");
  assert.equal(digest(await readFile(o2.full)), o2.sha256);

  // Idempotent repeat restore
  const repeatRes = await lifecycle.restore({
    batchId: batch.batchId,
    confirmation: `RESTORE ${batch.batchId}`,
  });
  assert.deepEqual(repeatRes.identicalSkipped.sort(), [o1.rel, o2.rel].sort());
  assert.deepEqual(repeatRes.restored, []);
});

test("restore rejects corrupt/missing quarantined assets, invalid manifests, and supports synthetic legacy Mission 005 format", async (t) => {
  const { root, state } = await setupWorkspace(t);
  const o1 = await writeSyntheticMedia(root, `${idC}.webp`, "legacy-asset-content");

  // Create synthetic Mission 005 legacy manifest batch (strictly inside temp workspace)
  const legacyBatchDir = path.join(state, "trash", "mission-005-synthetic");
  await mkdir(legacyBatchDir, { recursive: true });
  await writeFile(path.join(legacyBatchDir, `${idC}.webp`), "legacy-asset-content", "utf8");
  await rm(o1.full);
  await saveJson(path.join(legacyBatchDir, "quarantine-manifest.json"), {
    mission: "Mission 005",
    generatedAt: "2026-12-14T18:41:00.638Z",
    permanentlyDeleted: false,
    files: [
      {
        originalPath: o1.rel,
        quarantinePath: `.atlas/trash/mission-005-synthetic/${idC}.webp`,
        bytes: o1.bytes,
        sha256: o1.sha256,
      },
    ],
  });

  // Invalid batch manifest also present
  const badDir = path.join(state, "trash", "bad-batch");
  await mkdir(badDir, { recursive: true });
  await saveJson(path.join(badDir, "quarantine-manifest.json"), { invalid: true });

  const lifecycle = createMediaLifecycle({ root, state });
  const listing = await lifecycle.listBatches();
  assert.equal(listing.batches.length, 2);
  const legacyBatch = listing.batches.find((b) => b.batchId === "mission-005-synthetic");
  assert.equal(legacyBatch.legacyFormat, true);
  assert.equal(legacyBatch.canRestore, true);

  await assert.rejects(
    lifecycle.restore({ batchId: "bad-batch", confirmation: "RESTORE bad-batch" }),
    /Invalid quarantine manifest/i,
  );

  // Restore synthetic legacy batch
  const restored = await lifecycle.restore({
    batchId: "mission-005-synthetic",
    confirmation: "RESTORE mission-005-synthetic",
  });
  assert.deepEqual(restored.restored, [o1.rel]);

  // Corrupt quarantined copy fails integrity check when destination is absent
  await rm(o1.full);
  await writeFile(path.join(legacyBatchDir, `${idC}.webp`), "tampered-bytes", "utf8");
  await assert.rejects(
    lifecycle.restore({ batchId: "mission-005-synthetic", confirmation: "RESTORE mission-005-synthetic" }),
    /Integrity check failed/i,
  );

  // Missing quarantined file reports missing
  await rm(path.join(legacyBatchDir, `${idC}.webp`));
  const afterMissing = await lifecycle.listBatches();
  assert.equal(afterMissing.batches.find((b) => b.batchId === "mission-005-synthetic").canRestore, false);
  await assert.rejects(
    lifecycle.restore({ batchId: "mission-005-synthetic", confirmation: "RESTORE mission-005-synthetic" }),
    /Missing quarantined asset/i,
  );
});

test("CLI dry-run and Studio HTTP endpoints enforce loopback auth, origin CSRF, confirmation, and stale checks", async (t) => {
  const { root, state } = await setupWorkspace(t);
  const orphan = await writeSyntheticMedia(root, `${idF}.webp`, "api-orphan");

  // CLI dry-run produces valid JSON and leaves trash absent
  const cliOut = execFileSync(
    process.execPath,
    ["studio/media-audit-cli.mjs", "--json", "--root", root, "--state", state],
    { encoding: "utf8" },
  );
  const cliJson = JSON.parse(cliOut);
  assert.equal(cliJson.counts.orphan, 1);
  assert.equal(cliJson.items[0].path, orphan.rel);
  await assert.rejects(access(path.join(state, "trash")), { code: "ENOENT" });

  // Launch isolated Studio server against temp workspace
  const studio = await startStudio({ root, state });
  t.after(() => studio.close());

  // Unauthenticated request rejected (401)
  assert.equal((await fetch(`${studio.origin}/api/media-lifecycle/audit`)).status, 401);

  // Wrong Host header rejected (403)
  const port = new URL(studio.origin).port;
  const wrongHostStatus = await new Promise((resolve, reject) => {
    http
      .get(`${studio.origin}/api/media-lifecycle/audit`, { headers: { Host: `localhost:${port}` } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      })
      .on("error", reject);
  });
  assert.equal(wrongHostStatus, 403);

  // Redeem session cookie once
  const redeemed = await fetch(studio.loginUrl, { redirect: "manual" });
  const cookie = redeemed.headers.get("set-cookie").split(";")[0];

  // Wrong Origin CSRF rejected (403)
  const wrongOrigin = await fetch(`${studio.origin}/api/media-lifecycle/quarantine`, {
    method: "POST",
    headers: { Cookie: cookie, Origin: "https://example.invalid", "Content-Type": "application/json" },
    body: JSON.stringify({ auditId: cliJson.auditId, paths: [orphan.rel], confirmation: "PRUNE 1 FILES" }),
  });
  assert.equal(wrongOrigin.status, 403);

  // Valid GET audit & batches
  const auditRes = await fetch(`${studio.origin}/api/media-lifecycle/audit`, { headers: { Cookie: cookie } });
  assert.equal(auditRes.status, 200);
  const auditBody = await auditRes.json();
  assert.equal(auditBody.auditId, cliJson.auditId);

  const authHeaders = { Cookie: cookie, Origin: studio.origin, "Content-Type": "application/json" };

  // Invalid confirmation (400) & stale audit (409)
  const badConfirm = await fetch(`${studio.origin}/api/media-lifecycle/quarantine`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ auditId: auditBody.auditId, paths: [orphan.rel], confirmation: "WRONG" }),
  });
  assert.equal(badConfirm.status, 400);

  const staleReq = await fetch(`${studio.origin}/api/media-lifecycle/quarantine`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ auditId: "0".repeat(24), paths: [orphan.rel], confirmation: "PRUNE 1 FILES" }),
  });
  assert.equal(staleReq.status, 409);

  // Successful quarantine -> listBatches -> restore via HTTP API
  const qRes = await fetch(`${studio.origin}/api/media-lifecycle/quarantine`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ auditId: auditBody.auditId, paths: [orphan.rel], confirmation: "PRUNE 1 FILES" }),
  });
  assert.equal(qRes.status, 200);
  const qBatch = await qRes.json();
  assert.equal(qBatch.status, "quarantined");

  const listRes = await fetch(`${studio.origin}/api/media-lifecycle/batches`, { headers: { Cookie: cookie } });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.batches.length, 1);

  const rRes = await fetch(`${studio.origin}/api/media-lifecycle/restore`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ batchId: qBatch.batchId, confirmation: `RESTORE ${qBatch.batchId}` }),
  });
  assert.equal(rRes.status, 200);
  const rBody = await rRes.json();
  assert.deepEqual(rBody.restored, [orphan.rel]);
  assert.ok((await lstat(orphan.full)).isFile());
});

test("security hardening: encrypted backups fail closed, process locks prevent contention, and tampered manifests/trash are rejected", async (t) => {
  const { root, state } = await setupWorkspace(t);
  const orphan = await writeSyntheticMedia(root, `${idA}.webp`, "backup-test-orphan");
  const lifecycle = createMediaLifecycle({ root, state });

  // 1. Encrypted backup under .atlas/backups/ forces fail-closed unknown & blocks quarantine (409)
  const preBackupAudit = await lifecycle.audit();
  assert.equal(preBackupAudit.counts.orphan, 1);

  await mkdir(path.join(state, "backups"), { recursive: true });
  await writeFile(path.join(state, "backups", "atlas-backup-20261215T000000000Z-deadbeef.atlas"), "encrypted-payload", "utf8");

  const blockedAudit = await lifecycle.audit();
  assert.equal(blockedAudit.canQuarantine, false);
  assert.equal(blockedAudit.counts.orphan, 0);
  assert.equal(blockedAudit.counts.unknown, 1);
  assert.ok(blockedAudit.blockingErrors.some((e) => e.source === "encrypted-backup"));

  const cliExit2 = (() => {
    try {
      execFileSync(process.execPath, ["studio/media-audit-cli.mjs", "--json", "--root", root, "--state", state], {
        cwd: process.cwd(),
        encoding: "utf8",
      });
      return { code: 0, parsed: null };
    } catch (err) {
      return { code: err.status, parsed: JSON.parse(err.stdout) };
    }
  })();
  assert.equal(cliExit2.code, 2);
  assert.equal(cliExit2.parsed.canQuarantine, false);

  await assert.rejects(
    lifecycle.quarantine({ auditId: preBackupAudit.auditId, paths: [orphan.rel], confirmation: "PRUNE 1 FILES" }),
    (err) => err.status === 409 && /blocked/i.test(err.message),
  );

  // Remove backup -> clean again
  await rm(path.join(state, "backups"), { recursive: true, force: true });
  const cleanAudit = await lifecycle.audit();
  assert.equal(cleanAudit.counts.orphan, 1);

  // 2. Cross-process lock contention (live PID holds media-lifecycle.lock; then live external state.lock; then stale dead PID recovery)
  const mlLockPath = path.join(state, "media-lifecycle.lock");
  await saveJson(mlLockPath, { pid: process.pid, token: "active-other-holder" });
  await assert.rejects(
    lifecycle.quarantine({ auditId: cleanAudit.auditId, paths: [orphan.rel], confirmation: "PRUNE 1 FILES" }),
    (err) => err.status === 409 && /in progress|lock/i.test(err.message),
  );
  await rm(mlLockPath, { force: true });

  // Stale dead PID lock recovers cleanly
  await saveJson(mlLockPath, { pid: 999_999, token: "dead-holder" });
  const quarantined = await lifecycle.quarantine({
    auditId: cleanAudit.auditId,
    paths: [orphan.rel],
    confirmation: "PRUNE 1 FILES",
  });
  assert.equal(quarantined.status, "quarantined");
  assert.equal(quarantined.files[0].fileStatus, "quarantined");

  // 3. Host absolute path non-leakage on partial-failure error message
  const orphan2 = await writeSyntheticMedia(root, `${idB}.webp`, "partial-fail-check");
  const audit2 = await lifecycle.audit();
  const failingLifecycle = createMediaLifecycle({
    root,
    state,
    quarantineTestHook: async () => {
      throw new Error("Simulated copy abort");
    },
  });
  await assert.rejects(
    failingLifecycle.quarantine({ auditId: audit2.auditId, paths: [orphan2.rel], confirmation: "PRUNE 1 FILES" }),
    (err) => !err.message.includes(root) && !err.message.includes(state),
  );

  // 4. Tampered manifest filename traversal & tampered trash file SHA-256 detection in listBatches()
  const tamperedBatchDir = path.join(state, "trash", "tampered-batch");
  await mkdir(tamperedBatchDir, { recursive: true });
  await saveJson(path.join(tamperedBatchDir, "quarantine-manifest.json"), {
    schemaVersion: 2,
    batchId: "tampered-batch",
    createdAt: new Date().toISOString(),
    auditId: "0".repeat(24),
    status: "quarantined",
    files: [
      {
        originalPath: `public/media/${idC}.webp`,
        filename: `../${idC}.webp`,
        bytes: 5,
        sha256: digest("hello"),
      },
    ],
  });
  const badBatchList = await lifecycle.listBatches();
  const invalidBatch = badBatchList.batches.find((b) => b.batchId === "tampered-batch");
  assert.equal(invalidBatch.status, "invalid_manifest");
  assert.equal(invalidBatch.canRestore, false);

  // Tamper real quarantined copy bytes -> listBatches() flags hash mismatch and blocks restore
  const qFileDisk = path.join(state, "trash", quarantined.batchId, `${idA}.webp`);
  await writeFile(qFileDisk, "CORRUPTED", "utf8");
  const listAfterTamper = await lifecycle.listBatches();
  const tamperedReal = listAfterTamper.batches.find((b) => b.batchId === quarantined.batchId);
  assert.equal(tamperedReal.canRestore, false);
  assert.ok(tamperedReal.integrityWarnings.some((w) => /Hash mismatch/i.test(w)));
  assert.equal(tamperedReal.files[0].integrityOk, false);
});
