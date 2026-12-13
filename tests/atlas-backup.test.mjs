import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, open, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { createBackupService } from "../studio/backup.mjs";
import { archivePath, readArchive } from "../studio/recovery-archive.mjs";

const command = promisify(execFile);
const passphrase = "Fixture archive passphrase with enough entropy";

async function git(root, ...argv) {
  return (await command("git", ["-c", "core.longpaths=true", ...argv], { cwd: root, windowsHide: true })).stdout.trim();
}

async function initialize(repo, entry, content) {
  await mkdir(repo, { recursive: true });
  await git(repo, "init", "--initial-branch=codex/recovery");
  await git(repo, "config", "user.email", "atlas-test@example.invalid");
  await git(repo, "config", "user.name", "Atlas Recovery Test");
  await writeFile(path.join(repo, entry), content);
  await git(repo, "add", "--", entry);
  await git(repo, "commit", "-m", "Create local recovery fixture");
}

async function fixture(t) {
  const base = await realpath(os.tmpdir());
  const temporary = await mkdtemp(path.join(base, "atlas-backup-tests-"));
  t.after(async () => {
    if (path.dirname(temporary) === base && path.basename(temporary).startsWith("atlas-backup-tests-") &&
        await realpath(temporary) === temporary) {
      await rm(temporary, { recursive: true, force: true, maxRetries: 3 });
    }
  });
  const root = path.join(temporary, "source");
  const state = path.join(root, ".atlas");
  await initialize(root, "README.md", "Published source before local edits.");
  await writeFile(path.join(root, ".gitignore"), "/.atlas/\n/.env*\n/node_modules/\n/out/\n");
  await writeFile(path.join(root, "README.md"), "Current working source, including local edits.");
  await writeFile(path.join(root, ".env.local"), "PRIVATE_CREDENTIAL_TEST_SENTINEL");
  await writeFile(path.join(root, "private.key"), "PRIVATE_KEY_TEST_SENTINEL");
  await mkdir(path.join(root, "public"));
  await writeFile(path.join(root, "public", "asset.bin"), Buffer.alloc(1025, 17));
  await mkdir(path.join(state, "media"), { recursive: true });
  await mkdir(path.join(state, "previews"), { recursive: true });
  await writeFile(path.join(state, "draft.json"), JSON.stringify({ draft: "PRIVATE_DRAFT_TEST_SENTINEL" }));
  await writeFile(path.join(state, "media", "private.bin"), "PRIVATE_MEDIA_TEST_SENTINEL");
  await writeFile(path.join(state, "previews", "index.html"), "PREVIEW_BUILD_TEST_SENTINEL");
  return { temporary, root, state, service: createBackupService({ root, state }) };
}

test("Atlas handover is a portable integrity-checked TAR archive of source and public assets", async (t) => {
  const { temporary, state, service } = await fixture(t);
  const pack = await service.create({ kind: "handover" });
  assert.equal(pack.kind, "handover");
  assert.equal(pack.privateEntries, 0);
  assert.equal(pack.gitRepositories, 0);
  assert.ok(pack.verifiedAt);
  const archive = path.join(state, "backups", pack.name);
  const manifest = await readArchive(archive, "handover");
  assert.deepEqual(manifest.files.map(({ name }) => name), ["workspace/.gitignore", "workspace/README.md",
    "workspace/public/asset.bin"]);
  const destination = path.join(temporary, "handover");
  const result = await service.restore({ name: pack.name, destination, confirmation: "RESTORE" });
  assert.equal(result.destination, destination);
  assert.equal(await readFile(path.join(destination, "README.md"), "utf8"),
    "Current working source, including local edits.");
  assert.deepEqual(await readFile(path.join(destination, "public", "asset.bin")), Buffer.alloc(1025, 17));
  await assert.rejects(access(path.join(destination, ".atlas")));
});

test("Atlas encrypted archive restores current source, private media, drafts, and independent Git repositories", async (t) => {
  const { temporary, root, state, service } = await fixture(t);
  const privateRepo = path.join(state, "draft-git");
  await initialize(privateRepo, "encrypted.atlas", "Fixture for a private repository");
  await git(privateRepo, "remote", "add", "origin", "https://example.invalid/private-repository.git");
  await git(root, "tag", "atlas-test-tag");
  await writeFile(path.join(state, "config.json"), JSON.stringify({
    siteOrigin: "https://example.invalid",
    deploymentMode: "simulated",
    backupDestination: path.join(temporary, "old-drive"),
    simulationRemote: path.join(temporary, "old-simulation"),
    draftRemote: path.join(temporary, "old-draft-repo"),
  }));
  const baseline = await git(root, "rev-parse", "HEAD");
  const privateHead = await git(privateRepo, "rev-parse", "HEAD");
  const independent = path.join(temporary, "independent");
  await mkdir(independent);
  const archive = await service.create({ password: passphrase, destination: independent });
  assert.equal(archive.copied, true);
  assert.equal(archive.gitRepositories, 2);
  assert.equal(archive.privateEntries, 4);
  assert.ok((await service.list())[0].verifiedAt);
  const portable = createBackupService({ root, state, archiveDirectory: independent });
  await assert.rejects(portable.verify({ name: archive.name, password: "incorrect passphrase" }), /authentication/iu);
  assert.equal((await portable.verify({ name: archive.name, password: passphrase })).revision, baseline);
  const destination = path.join(temporary, "recovered");
  await assert.rejects(portable.restore({ name: archive.name, password: passphrase, destination }), /RESTORE/u);
  const restored = await portable.restore({ name: archive.name, password: passphrase, destination, confirmation: "RESTORE" });
  assert.equal(restored.revision, baseline);
  assert.equal(await git(destination, "rev-parse", "HEAD"), baseline);
  assert.equal(await git(destination, "tag", "--list"), "atlas-test-tag");
  assert.equal(await git(destination, "status", "--short", "--", "README.md"), "M README.md");
  assert.equal(await readFile(path.join(destination, ".atlas", "draft.json"), "utf8"),
    JSON.stringify({ draft: "PRIVATE_DRAFT_TEST_SENTINEL" }));
  assert.equal(await readFile(path.join(destination, ".atlas", "media", "private.bin"), "utf8"),
    "PRIVATE_MEDIA_TEST_SENTINEL");
  assert.equal(await git(path.join(destination, ".atlas", "draft-git"), "rev-parse", "HEAD"), privateHead);
  assert.equal(await git(path.join(destination, ".atlas", "draft-git"), "remote"), "");
  assert.deepEqual(JSON.parse(await readFile(path.join(destination, ".atlas", "config.json"), "utf8")), {
    siteOrigin: "https://example.invalid",
    deploymentMode: "disabled",
    backupDestination: "",
    simulationRemote: "",
    draftRemote: "",
  });
  await assert.rejects(access(path.join(destination, ".atlas", "previews", "index.html")));
  await assert.rejects(access(path.join(destination, ".env.local")));
  await assert.rejects(access(path.join(destination, "private.key")));
  await assert.rejects(portable.restore({ name: archive.name, password: passphrase, destination, confirmation: "RESTORE" }),
    /new recovery directory/iu);
  const raw = await open(path.join(independent, archive.name), "r+");
  try {
    const { size } = await raw.stat();
    const tag = Buffer.alloc(1);
    await raw.read(tag, 0, 1, size - 1);
    tag[0] ^= 128;
    await raw.write(tag, 0, 1, size - 1);
  } finally {
    await raw.close();
  }
  const rejected = path.join(temporary, "untrusted-copy");
  await assert.rejects(portable.restore({ name: archive.name, password: passphrase, destination: rejected,
    confirmation: "RESTORE" }), /authentication/iu);
  await assert.rejects(access(rejected));
  assert.ok((await readdir(temporary)).every((name) => !name.startsWith(".atlas-recovery-")));
});

test("Atlas checkpoints deduplicate unchanged drafts and apply bounded retention", async (t) => {
  const { state, service } = await fixture(t);
  assert.equal((await service.checkpoint({ keep: 2 })).created, true);
  assert.equal((await service.checkpoint({ keep: 2 })).created, false);
  for (const draft of ["previous edit", "latest edit"]) {
    await writeFile(path.join(state, "draft.json"), JSON.stringify({ draft }));
    assert.equal((await service.checkpoint({ keep: 2 })).created, true);
  }
  assert.equal((await readdir(path.join(state, "draft-checkpoints"))).length, 2);
  const oldest = await service.create({ kind: "handover" });
  await service.create({ kind: "handover" });
  await assert.rejects(service.prune({ keep: 1, kind: "handover" }), /PRUNE/u);
  assert.deepEqual((await service.prune({ keep: 1, kind: "handover", confirmation: "PRUNE" })).removed, [oldest.name]);
});

test("Atlas archive paths reject traversal, aliases, special files and platform-specific syntax", () => {
  for (const name of ["../draft", "/draft", "C:/draft.txt", "file:stream", "part/../draft", "part\\draft",
    "folder//file", "folder/CON.json", "folder/COM¹.txt", "folder/file.", "folder/file ", ""]) {
    assert.throws(() => archivePath(name), /unsafe/iu);
  }
  assert.equal(archivePath("workspace/docs/atlas/Guide with spaces.md"), "workspace/docs/atlas/Guide with spaces.md");
});
