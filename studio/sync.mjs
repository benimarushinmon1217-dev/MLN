import { createCipheriv, createDecipheriv, randomBytes, scrypt } from "node:crypto";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { AtlasError, digest, git, json, readJson, saveJson, shaPattern, time } from "./core.mjs";
import { validateWorkspace } from "./drafts.mjs";
import { acceptFastForward, bareRepository, refValue, transferLocalBranch } from "./local-git.mjs";

const keyFor = promisify(scrypt);
const magic = Buffer.from("MLNATLAS-DRAFT1\n");
const saltLength = 16;
const nonceLength = 12;
const tagLength = 16;
const maximum = 72 * 1024 * 1024;
const ref = "refs/heads/atlas-drafts";
const capsuleName = "draft.atlas-encrypted";
const identity = ["-c", "user.name=MLN Content Studio", "-c", "user.email=content-studio@localhost", "-c", "commit.gpgsign=false"];

function passphrase(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 256) {
    throw new AtlasError("Enter the shared draft transfer passphrase (12–256 characters).");
  }
}

function workspaceDigest(workspace) {
  return digest(json({ baseDigest: workspace.baseDigest, content: workspace.content, decisions: workspace.decisions }));
}

export async function encryptDraft(payload, password) {
  passphrase(password);
  const clear = Buffer.from(json(payload));
  if (clear.length > maximum) throw new AtlasError("Draft capsule exceeds its maximum size.", 413);
  const salt = randomBytes(saltLength);
  const nonce = randomBytes(nonceLength);
  const key = await keyFor(password, salt, 32, { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  try {
    const cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(magic);
    const encrypted = Buffer.concat([cipher.update(clear), cipher.final()]);
    return Buffer.concat([magic, salt, nonce, cipher.getAuthTag(), encrypted]);
  } finally {
    key.fill(0);
    clear.fill(0);
  }
}

export async function decryptDraft(input, password) {
  passphrase(password);
  const offset = magic.length + saltLength + nonceLength + tagLength;
  if (input.length <= offset || input.length > maximum + offset || !input.subarray(0, magic.length).equals(magic)) {
    throw new AtlasError("Git did not contain a supported Atlas draft capsule.");
  }
  const salt = input.subarray(magic.length, magic.length + saltLength);
  const nonce = input.subarray(magic.length + saltLength, offset - tagLength);
  const key = await keyFor(password, salt, 32, { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  let first;
  let clear;
  try {
    const cipher = createDecipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(magic);
    cipher.setAuthTag(input.subarray(offset - tagLength, offset));
    first = cipher.update(input.subarray(offset));
    clear = Buffer.concat([first, cipher.final()]);
    return JSON.parse(clear.toString("utf8"));
  } catch {
    throw new AtlasError("The draft capsule was modified or the passphrase did not match.", 409);
  } finally {
    key.fill(0);
    first?.fill(0);
    clear?.fill(0);
  }
}

export function createSync({ state, config, drafts, media }) {
  const repo = path.join(state, "draft-git");
  const statusFile = path.join(state, "draft-sync.json");

  async function status() {
    const settings = await config.read();
    const previous = await readJson(statusFile, null);
    const current = await drafts.get();
    return { configured: Boolean(settings.draftRemote), last: previous, localChanges: !previous || previous.digest !== workspaceDigest(current) };
  }

  async function check(hooks = {}) {
    const settings = await config.read();
    const remote = await bareRepository(settings.draftRemote, hooks);
    return { remote, hash: await refValue(remote, ref, hooks) };
  }

  async function checkRemote(hooks = {}) {
    const seen = await check(hooks);
    const summary = await status();
    return { ...summary, remoteRevision: seen.hash, remoteChanges: Boolean(seen.hash && seen.hash !== summary.last?.revision) };
  }

  async function commitCapsule(capsule, hooks) {
    await writeFile(path.join(repo, capsuleName), capsule, { mode: 0o600, flush: true });
    await git(repo, ["add", "--", capsuleName], hooks);
    const expected = (await git(repo, ["ls-files", "-z"], hooks)).stdout;
    if (expected !== `${capsuleName}\0`) throw new AtlasError("The draft history contains unexpected files.", 409);
    await git(repo, [...identity, "commit", "--quiet", "-m", "Encrypted Studio draft checkpoint"], hooks);
    return (await git(repo, ["rev-parse", "HEAD"], hooks)).stdout.trim();
  }

  async function readCapsule(revision, password, hooks) {
    const entries = (await git(repo, ["ls-tree", revision, "--", capsuleName], hooks)).stdout.trim();
    const object = /^100644 blob ([0-9a-f]{40,64})\t/.exec(entries)?.[1];
    const list = (await git(repo, ["ls-tree", "--name-only", "-z", revision], hooks)).stdout;
    if (!object || list !== `${capsuleName}\0`) throw new AtlasError("The private Git revision contains unexpected files.");
    const size = Number((await git(repo, ["cat-file", "-s", object], hooks)).stdout);
    if (!Number.isSafeInteger(size) || size < magic.length || size > maximum + 128) throw new AtlasError("The draft capsule is too large.");
    const { stdout: data } = await git(repo, ["cat-file", "blob", object], { ...hooks, binary: true, maxOutput: size });
    if (data.length !== size) throw new AtlasError("The private Git capsule could not be read.");
    return decryptDraft(data, password);
  }

  async function sync({ password, revision }, hooks = {}) {
    passphrase(password);
    const workspace = await drafts.get();
    if (workspace.revision !== revision) throw new AtlasError("Save the current edits first and retry.", 409);
    const { remote, hash } = await check(hooks);
    await mkdir(repo, { recursive: true, mode: 0o700 });
    if (!(await stat(path.join(repo, ".git")).catch(() => null))) await git(repo, ["init", "--quiet", "--initial-branch=atlas-drafts"], hooks);
    const stored = await readJson(statusFile, null);
    const fingerprint = workspaceDigest(workspace);
    const local = await refValue(repo, ref, hooks);
    if (!hash && stored?.revision) throw new AtlasError("The private remote branch is missing. Preserve the local copy and verify the configured destination.", 409);
    let revisionAfter = hash;
    let action = "unchanged";
    let finalDigest = fingerprint;
    if (hash && local !== hash) {
      await transferLocalBranch({ source: remote, target: repo, ref, revision: hash, workspace: state }, hooks);
      const canPush = local && (await git(repo, ["merge-base", "--is-ancestor", hash, local], { ...hooks, allow: [0, 1] })).code === 0;
      if (!canPush) {
        if (local && (await git(repo, ["merge-base", "--is-ancestor", local, hash], { ...hooks, allow: [0, 1] })).code !== 0) {
          throw new AtlasError("Private draft histories diverged. Preserve both encrypted branches and reconcile the copies before retrying.", 409);
        }
        const incoming = await readCapsule(hash, password, hooks);
        validateWorkspace(incoming.workspace, workspace.base);
        finalDigest = workspaceDigest(incoming.workspace);
        if (finalDigest !== fingerprint) {
          if (workspace.revision !== 0 && fingerprint !== stored?.digest) throw new AtlasError("Local and incoming drafts have edits. The incoming encrypted revision is retained locally for recovery.", 409);
          if (workspace.baseDigest !== incoming.workspace.baseDigest) throw new AtlasError("The incoming draft uses a different approved base.", 409);
          await media.importDraftMedia(incoming.media, incoming.workspace.content);
          await drafts.importDraft(incoming.workspace, revision);
        }
        await git(repo, ["merge", "--ff-only", hash], hooks);
        action = "downloaded";
        const next = { revision: hash, digest: finalDigest, time: time(), action };
        await saveJson(statusFile, next);
        return next;
      }
    }
    if (hash && workspace.revision === 0 && !stored) throw new AtlasError("Review the private remote before replacing its draft.", 409);
    if (hash && fingerprint === stored?.digest && local === hash) {
      const proposal = await readCapsule(hash, password, hooks);
      if (workspaceDigest(proposal.workspace) !== fingerprint) throw new AtlasError("The synchronized capsule no longer matches this draft.", 409);
    } else {
      let localMatches = false;
      if (local) {
        const last = await readCapsule(local, password, hooks);
        localMatches = workspaceDigest(last.workspace) === fingerprint;
      }
      if (localMatches) revisionAfter = local;
      else {
        const references = await media.exportDraftMedia(workspace.content);
        revisionAfter = await commitCapsule(await encryptDraft({ workspace, media: references }, password), hooks);
      }
      if (revisionAfter !== hash) {
        if (!shaPattern.test(revisionAfter)) throw new AtlasError("Invalid draft revision after local commit.");
        await transferLocalBranch({ source: repo, target: remote, ref, revision: revisionAfter, workspace: state }, hooks);
        await acceptFastForward(remote, ref, revisionAfter, hash, hooks);
      }
      if ((await check(hooks)).hash !== revisionAfter) throw new AtlasError("The private Git remote did not confirm the requested revision.", 409);
      action = "uploaded";
    }
    const next = { revision: revisionAfter, digest: finalDigest, time: time(), action };
    await saveJson(statusFile, next);
    return next;
  }

  return { status, checkRemote, sync };
}
