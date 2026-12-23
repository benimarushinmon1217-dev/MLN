import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import {
  copyFile, lstat, mkdir, mkdtemp, open, readFile, readdir, realpath, rename, rm, writeFile,
} from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { archivePath, readArchive, readPassword, writeArchive } from "./recovery-archive.mjs";

const command = promisify(execFile);
const safeArchiveName = /^atlas-(backup|handover)-(\d{8}T\d{9}Z)-[a-f\d]{8}\.(atlas|tar\.gz)$/u;
const safeCheckpointName = /^draft-\d{8}T\d{9}Z-[a-f\d]{8}\.json$/u;
const stateTrees = new Set(["draft-checkpoints", "media", "schedules", "releases", "draft-git", "production"]);
const excluded = new Set([
  ".git", ".atlas", ".next", ".test-dist", ".npm", ".ssh", ".aws", ".codex", ".agents", ".pnp",
  ".vercel", "node_modules", "out", "build", "dist", "coverage", "backups", "previews", "logs",
  ".env", ".npmrc", "credentials", "secrets", ".ds_store", "thumbs.db",
]);
const secretFilename = /(?:^\.env(?!\.example$)|\.(?:pem|ppk|key|pfx|p12|kdbx|jks|keystore|log|tsbuildinfo)$|^(?:id_rsa|id_ed25519|secret|credentials?)(?:\.|$)|(?:^|[.-])secrets?\.json$)/iu;
const releaseRepoPath = /^releases\/[a-z0-9-]{1,80}\/work$/u;
const releaseId = /^[a-f\d]{16}$/u;
const objectId = /^[a-f\d]{40}(?:[a-f\d]{24})?$/u;

function stamp() {
  return new Date().toISOString().replace(/[-:.]/gu, "");
}

function identifier() {
  return randomUUID().slice(0, 8);
}

function normalized(name) {
  const canonical = path.resolve(name);
  return process.platform === "win32" ? canonical.toLowerCase() : canonical;
}

function inside(folder, target) {
  const offset = path.relative(normalized(folder), normalized(target));
  return offset === "" || (!path.isAbsolute(offset) && offset !== ".." && !offset.startsWith(`..${path.sep}`));
}

function allowed(source) {
  const parts = archivePath(source).split("/");
  return parts.every((segment) => !excluded.has(segment.toLowerCase()) && !secretFilename.test(segment)) &&
    !["next-env.d.ts", ".eslintcache", ".git-credentials", "application_default_credentials.json",
      "local.settings.json", "studio.config.local.json"].includes(parts.at(-1).toLowerCase());
}

function privatePath(source) {
  if (!allowed(source)) return false;
  const [prefix, ...rest] = source.split("/");
  if (prefix === "production" && rest[0]?.toLowerCase() === "keys") return false;
  return !rest.length
    ? /^[a-z][a-z\d-]*\.json$/u.test(prefix) || stateTrees.has(prefix)
    : stateTrees.has(prefix) && rest.every((name) => !name.startsWith(".") && !/\.(?:lock|tmp|part)$/u.test(name));
}

async function existing(name) {
  try {
    return await lstat(name);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  }
}

async function regularPath(name, info) {
  return !info.isSymbolicLink() && normalized(await realpath(name)) === normalized(name);
}

async function directory(name, create = false) {
  let info;
  try {
    if (create) await mkdir(name, { recursive: true, mode: 0o700 });
    info = await lstat(name);
  } catch (error) {
    if (["ENOENT", "ENOTDIR", "EACCES", "EPERM"].includes(error.code)) {
      throw new Error("Choose an existing directory and check its permissions.");
    }
    throw error;
  }
  if (!info.isDirectory() || !(await regularPath(name, info))) {
    throw new Error("Choose an existing directory without symbolic links or junctions.");
  }
  return name;
}

function explicitPath(value) {
  if (typeof value !== "string" || !path.isAbsolute(value) || /\p{Cc}/u.test(value)) {
    throw new Error("Enter an absolute filesystem path.");
  }
  return path.resolve(value);
}

function git(cwd, argv, options = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/iu.test(key)));
  Object.assign(env, {
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null",
    GIT_OPTIONAL_LOCKS: "0",
    GIT_TERMINAL_PROMPT: "0",
    GIT_NO_REPLACE_OBJECTS: "1",
    GIT_ALLOW_PROTOCOL: "file",
  });
  return command("git", ["-c", "core.hooksPath=", "-c", "core.longpaths=true", ...argv], {
    cwd, env, timeout: 180_000, maxBuffer: 16 * 1024 * 1024, windowsHide: true, ...options,
  });
}

async function gitOutput(root, argv) {
  return (await git(root, argv)).stdout.trim();
}

async function optionalGitOutput(root, argv) {
  try {
    return await gitOutput(root, argv);
  } catch (error) {
    if (error.code === 1 || error.code === 128) return null;
    throw error;
  }
}

async function includeFile(entries, root, source, prefix) {
  const filename = path.join(root, ...source.split("/"));
  const info = await existing(filename);
  if (!info) return;
  if (!info.isFile() || !(await regularPath(filename, info))) {
    throw new Error(`A selected source entry is not a regular local file: ${source}.`);
  }
  entries.push({ name: `${prefix}/${source}`, source: filename, inspect: prefix === "workspace" });
}

async function walkWorkspaceFiles(root, state, parts = [], paths = []) {
  const folder = path.join(root, ...parts);
  await directory(folder);
  for (const item of await readdir(folder, { withFileTypes: true })) {
    const source = [...parts, item.name].join("/");
    const fullPath = path.join(root, ...parts, item.name);
    if (!allowed(source) || inside(state, fullPath)) continue;
    if (item.isSymbolicLink()) {
      throw new Error(`A selected source entry is not a regular local file: ${source}.`);
    }
    if (item.isDirectory()) {
      await walkWorkspaceFiles(root, state, [...parts, item.name], paths);
    } else if (item.isFile()) {
      paths.push(source);
    }
  }
  return paths;
}

async function sourceFiles(root, state, entries) {
  let paths;
  try {
    const { stdout } = await git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
    paths = [...new Set(stdout.split("\0").filter(Boolean))].sort();
  } catch (error) {
    if (error.code !== 128 && error.code !== "ENOENT") throw error;
    paths = (await walkWorkspaceFiles(root, state)).sort();
  }
  for (const source of paths) {
    if (!allowed(source) || inside(state, path.join(root, ...source.split("/")))) continue;
    await includeFile(entries, root, source, "workspace");
  }
  if (!entries.length) throw new Error("The repository does not contain files to package.");
}

async function privateFiles(state, entries) {
  const repositories = [];
  async function walk(parts) {
    const folder = path.join(state, ...parts);
    await directory(folder);
    const relative = parts.join("/");
    if (relative === "draft-git" || releaseRepoPath.test(relative)) {
      const marker = await existing(path.join(folder, ".git"));
      if (marker) {
        if (!marker.isDirectory() || marker.isSymbolicLink()) {
          throw new Error(`Private Git state is not a portable repository: ${relative}.`);
        }
        repositories.push(relative);
      }
    }
    for (const file of await readdir(folder, { withFileTypes: true })) {
      const source = [...parts, file.name].join("/");
      if (!privatePath(source)) continue;
      if (file.isDirectory()) await walk([...parts, file.name]);
      else await includeFile(entries, state, source, "private");
    }
  }
  await walk([]);
  return repositories.sort();
}

function descriptor(relative, revision, branch, bundles) {
  return { path: relative, revision, branch, entry: `history/${String(bundles.length).padStart(4, "0")}.bundle` };
}

async function bundle(repo, relative, temporary, entries, bundles) {
  const revision = await optionalGitOutput(repo, ["rev-parse", "--verify", "HEAD"]);
  if (!revision) return null;
  if (!objectId.test(revision)) throw new Error("Git returned an invalid repository revision.");
  const branch = await optionalGitOutput(repo, ["symbolic-ref", "-q", "HEAD"]);
  const record = descriptor(relative, revision, branch, bundles);
  const filename = path.join(temporary, path.basename(record.entry));
  await git(repo, ["bundle", "create", filename, "--all", "HEAD"]);
  await git(repo, ["bundle", "verify", filename]);
  entries.push({ name: record.entry, source: filename });
  bundles.push(record);
  return { revision, branch };
}

function archiveKind(name) {
  const match = typeof name === "string" && safeArchiveName.exec(name);
  if (!match || (match[1] === "backup" ? match[3] !== "atlas" : match[3] !== "tar.gz")) {
    throw new Error("Choose an Atlas archive from the backup list.");
  }
  return match[1];
}

async function digest(filename) {
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(filename)) hash.update(bytes);
  return hash.digest("hex");
}

function entryPath(name) {
  const [area, ...parts] = name.split("/");
  const relative = parts.join("/");
  const permit = area === "workspace" ? allowed(relative) : area === "private" ? privatePath(relative)
    : /^\d{4}\.bundle$/u.test(relative);
  if (!permit) throw new Error("Archive contains a restricted path.");
  return { area, parts };
}

function checkEntry(name) {
  entryPath(name);
}

async function verificationReceipt(filename) {
  const receipt = await existing(filename);
  if (receipt?.isFile() && receipt.size < 2048) {
    try {
      return JSON.parse(await readFile(filename, "utf8"));
    } catch {
      return undefined;
    }
  }
}

function validateManifest(manifest, kind) {
  if (typeof manifest.createdAt !== "string" || Number.isNaN(Date.parse(manifest.createdAt)) ||
      (manifest.revision !== null && !objectId.test(manifest.revision ?? "")) ||
      !Array.isArray(manifest.git) || (kind === "handover" && manifest.git.length)) {
    throw new Error("Archive metadata is invalid.");
  }
  const records = new Set(manifest.files.map(({ name }) => name));
  const repositories = new Set();
  const bundleEntries = new Set();
  for (const item of manifest.git) {
    if (!item || typeof item.path !== "string" ||
        (item.path !== "." && item.path !== "draft-git" && !releaseRepoPath.test(item.path)) ||
        !objectId.test(item.revision ?? "") ||
        !(item.branch === null || (typeof item.branch === "string" && /^refs\/heads\//u.test(item.branch))) ||
        !/^history\/\d{4}\.bundle$/u.test(item.entry ?? "") || !records.has(item.entry) ||
        repositories.has(item.path) || bundleEntries.has(item.entry) ||
        (item.path === "." && (manifest.revision !== item.revision || manifest.branch !== item.branch))) {
      throw new Error("Archive Git history metadata is invalid.");
    }
    repositories.add(item.path);
    bundleEntries.add(item.entry);
  }
  for (const entry of records) {
    if (entry.startsWith("history/") && !bundleEntries.has(entry)) throw new Error("Unknown archive Git history.");
  }
  if (kind === "backup" && manifest.revision && !repositories.has(".")) {
    throw new Error("Archive Git history is missing.");
  }
  return manifest;
}

async function restoreGit(workspace, staging, manifest) {
  const privateRoot = path.join(workspace, ".atlas");
  for (const item of manifest.git) {
    const repo = item.path === "." ? workspace : path.join(privateRoot, ...item.path.split("/"));
    const bundlePath = path.join(staging, ...item.entry.split("/"));
    const gitDir = path.join(repo, ".git");
    await mkdir(repo, { recursive: true, mode: 0o700 });
    await git(staging, ["-c", "init.templateDir=", "clone", "--mirror", "--", bundlePath, gitDir]);
    await git(repo, ["--git-dir", gitDir, "config", "--local", "--remove-section", "remote.origin"]);
    await git(repo, ["--git-dir", gitDir, "config", "--local", "core.bare", "false"]);
    if (process.platform === "win32") await git(repo, ["config", "--local", "core.longpaths", "true"]);
    if (item.branch) {
      await git(repo, ["check-ref-format", item.branch]);
      const found = await gitOutput(repo, ["rev-parse", "--verify", item.branch]);
      if (found !== item.revision) throw new Error("The restored Git branch does not match its archived revision.");
      await git(repo, ["symbolic-ref", "HEAD", item.branch]);
    } else {
      await git(repo, ["update-ref", "--no-deref", "HEAD", item.revision]);
    }
    await git(repo, ["read-tree", "HEAD"]);
  }
}

async function resetWorkstationConfiguration(workspace) {
  const file = path.join(workspace, ".atlas", "config.json");
  if (!(await existing(file))) return;
  const config = JSON.parse(await readFile(file, "utf8"));
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("The archived Studio configuration is invalid.");
  }
  await writeFile(file, JSON.stringify({
    ...config,
    deploymentMode: "disabled",
    draftRemote: "",
    simulationRemote: "",
    backupDestination: "",
  }, null, 2) + "\n", { mode: 0o600, flush: true });
}

async function resetInterruptedReviews(workspace, manifest) {
  const releases = path.join(workspace, ".atlas", "releases");
  if (!(await existing(releases))) return;
  const bundledHeads = new Map(manifest.git.map((item) => [item.path, item.revision]));
  for (const entry of await readdir(releases, { withFileTypes: true })) {
    if (!entry.isDirectory() || !releaseId.test(entry.name)) continue;
    const filename = path.join(releases, entry.name, "review.json");
    if (!(await existing(filename))) continue;
    const review = JSON.parse(await readFile(filename, "utf8"));
    if (!["validating", "ready", "publishing"].includes(review?.state)) continue;
    const repo = bundledHeads.get(`releases/${entry.name}/work`);
    if (review.state === "publishing" && repo && repo !== review.base) continue;
    await writeFile(filename, JSON.stringify({
      ...review,
      state: "cancelled",
      error: "Recovery preserved the candidate. Prepare a new review to rebuild and verify its export.",
      recovery: { previousState: review.state, checkedAt: new Date().toISOString() },
    }, null, 2) + "\n", { mode: 0o600, flush: true });
  }
}

async function resetScheduledReleases(workspace) {
  const file = path.join(workspace, ".atlas", "schedules.json");
  if (!(await existing(file))) return;
  const saved = JSON.parse(await readFile(file, "utf8"));
  const records = Array.isArray(saved) ? saved : saved?.schedules ?? saved?.entries;
  if (!Array.isArray(records)) throw new Error("Archived publication schedules have an invalid shape.");
  const checkedAt = new Date().toISOString();
  for (const job of records) {
    if (!["scheduled", "running"].includes(job?.state)) continue;
    job.recovery = { previousState: job.state, checkedAt };
    job.state = "cancelled";
    job.error = "Recovery requires a fresh operator authorization and destination setup.";
    job.finishedAt = checkedAt;
  }
  await writeFile(file, JSON.stringify(saved, null, 2) + "\n", { mode: 0o600, flush: true });
}

async function removeTemporary(folder, owner, prefix) {
  const info = await existing(folder);
  if (info?.isDirectory() && normalized(path.dirname(folder)) === normalized(owner) &&
      path.basename(folder).startsWith(prefix) && await regularPath(folder, info)) {
    await rm(folder, { recursive: true, maxRetries: 3, retryDelay: 100 });
  }
}

async function rememberVerification(folder, filename, info) {
  const destination = path.join(folder, `${filename}.verified.json`);
  const tmp = `${destination}.${identifier()}.tmp`;
  await writeFile(tmp, JSON.stringify({ checkedAt: new Date().toISOString(), size: info.size, mtime: info.mtimeMs }),
    { flag: "wx", mode: 0o600 });
  try {
    await rename(tmp, destination);
  } finally {
    await rm(tmp, { force: true });
  }
}

function detail(manifest, name) {
  return {
    name,
    kind: manifest.kind,
    createdAt: manifest.createdAt,
    revision: manifest.revision,
    branch: manifest.branch,
    entries: manifest.files.length,
    privateEntries: manifest.files.filter(({ name: entry }) => entry.startsWith("private/")).length,
    gitRepositories: manifest.git.length,
  };
}

export function createBackupService({ root, state, archiveDirectory } = {}) {
  root = path.resolve(root ?? process.cwd());
  state = path.resolve(state ?? path.join(root, ".atlas"));
  const folder = path.resolve(archiveDirectory ?? path.join(state, "backups"));
  let active = false;

  function exclusive(task) {
    return async (options) => {
      if (active) throw new Error("Another backup or recovery operation is running.");
      active = true;
      try {
        return await task(options);
      } finally {
        active = false;
      }
    };
  }

  async function resolveArchive(name) {
    const kind = archiveKind(name);
    await directory(folder);
    const filename = path.join(folder, name);
    const info = await lstat(filename);
    if (!info.isFile() || !(await regularPath(filename, info))) throw new Error("Archive must be a regular file.");
    return { kind, filename, info };
  }

  async function list() {
    await directory(folder, true);
    const entries = [];
    for (const item of await readdir(folder, { withFileTypes: true })) {
      if (!item.isFile() || !safeArchiveName.test(item.name)) continue;
      const { kind, info } = await resolveArchive(item.name);
      let verifiedAt = null;
      const sidecar = path.join(folder, `${item.name}.verified.json`);
      const check = await verificationReceipt(sidecar);
      if (check?.size === info.size && check.mtime === info.mtimeMs) verifiedAt = check.checkedAt;
      entries.push({ name: item.name, kind, bytes: info.size, modifiedAt: info.mtime.toISOString(), verifiedAt });
    }
    return entries.sort((left, right) => right.modifiedAt.localeCompare(left.modifiedAt));
  }

  async function verify({ name, password } = {}) {
    const { kind, filename, info } = await resolveArchive(name);
    const manifest = validateManifest(await readArchive(filename, kind, password, checkEntry), kind);
    await rememberVerification(folder, name, info).catch(() => {});
    return { ...detail(manifest, name), bytes: info.size, verifiedAt: new Date().toISOString() };
  }

  async function create({ kind = "backup", password, destination } = {}) {
    if (!["backup", "handover"].includes(kind)) throw new Error("Choose an encrypted backup or a handover package.");
    if (kind === "backup") readPassword(password, { create: true });
    await directory(root);
    await directory(state, true);
    await directory(folder, true);
    let independent;
    if (destination) {
      independent = explicitPath(destination);
      if (inside(root, independent) || inside(state, independent) || inside(folder, independent)) {
        throw new Error("Choose an independent backup directory outside this workspace.");
      }
      await directory(independent);
    }
    const name = `atlas-${kind}-${stamp()}-${identifier()}.${kind === "backup" ? "atlas" : "tar.gz"}`;
    const temporary = await mkdtemp(path.join(folder, ".package-"));
    const filename = path.join(folder, name);
    const stagedArchive = path.join(temporary, name);
    const entries = [];
    const bundles = [];
    try {
      await sourceFiles(root, state, entries);
      let revision;
      let branch;
      if (kind === "backup") {
        const privateRepositories = await privateFiles(state, entries);
        const main = await bundle(root, ".", temporary, entries, bundles);
        revision = main?.revision;
        branch = main?.branch;
        for (const repository of privateRepositories) {
          await bundle(path.join(state, ...repository.split("/")), repository, temporary, entries, bundles);
        }
      } else {
        revision = await optionalGitOutput(root, ["rev-parse", "--verify", "HEAD"]);
        branch = await optionalGitOutput(root, ["symbolic-ref", "-q", "HEAD"]);
      }
      await writeArchive(stagedArchive, entries, {
        kind,
        createdAt: new Date().toISOString(),
        revision: revision ?? null,
        branch: branch ?? null,
        git: bundles,
      }, password);
      const manifest = validateManifest(await readArchive(stagedArchive, kind, password, checkEntry), kind);
      await rename(stagedArchive, filename);
      const info = await lstat(filename);
      await rememberVerification(folder, name, info).catch(() => {});
      let copied = false;
      let copyError;
      if (independent) {
        const copy = path.join(independent, name);
        let created = false;
        try {
          await copyFile(filename, copy, constants.COPYFILE_EXCL);
          created = true;
          if (await digest(filename) !== await digest(copy)) throw new Error("The independent copy failed its hash check.");
          copied = true;
        } catch (error) {
          if (created) await rm(copy, { force: true });
          copyError = error.code ? `Independent copy failed (${error.code}).` : error.message;
        }
      }
      return { ...detail(manifest, name), bytes: info.size, copied, copyError, verifiedAt: new Date().toISOString() };
    } finally {
      await removeTemporary(temporary, folder, ".package-");
    }
  }

  async function restore({ name, password, destination, confirmation } = {}) {
    if (confirmation !== "RESTORE") throw new Error("Type RESTORE to create the recovery workspace.");
    const { kind, filename } = await resolveArchive(name);
    const target = explicitPath(destination);
    const parent = path.dirname(target);
    if (inside(root, target) || inside(state, target) || inside(folder, target) || await existing(target)) {
      throw new Error("Choose a new recovery directory outside the current workspace and archive folder.");
    }
    await directory(parent);
    const temporary = await mkdtemp(path.join(parent, ".atlas-recovery-"));
    const workspace = path.join(temporary, "workspace");
    const start = Date.now();
    try {
      const manifest = validateManifest(await readArchive(filename, kind, password, async (entry, executable) => {
        const { area, parts } = entryPath(entry);
        const location = area === "history" ? path.join(temporary, "history") :
          area === "private" ? path.join(workspace, ".atlas") : workspace;
        const file = path.join(location, ...parts);
        await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
        return open(file, "wx", executable ? 0o700 : 0o600);
      }), kind);
      await restoreGit(workspace, temporary, manifest);
      await resetWorkstationConfiguration(workspace);
      await resetInterruptedReviews(workspace, manifest);
      await resetScheduledReleases(workspace);
      if (await existing(target)) throw new Error("The recovery directory appeared during verification. Choose a new path.");
      await rename(workspace, target);
      return { ...detail(manifest, name), destination: target, durationMs: Date.now() - start };
    } finally {
      await removeTemporary(temporary, parent, ".atlas-recovery-");
    }
  }

  async function checkpoint({ keep = 24 } = {}) {
    if (!Number.isInteger(keep) || keep < 1 || keep > 200) throw new Error("Keep between 1 and 200 draft checkpoints.");
    const draft = path.join(state, "draft.json");
    const info = await existing(draft);
    if (!info) return null;
    if (!info.isFile() || info.size > 4 * 1024 * 1024 || !(await regularPath(draft, info))) {
      throw new Error("The current draft is not a valid local checkpoint source.");
    }
    const bytes = await readFile(draft);
    JSON.parse(bytes.toString("utf8"));
    const checkpoints = await directory(path.join(state, "draft-checkpoints"), true);
    const names = (await readdir(checkpoints, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && safeCheckpointName.test(entry.name))
      .map((entry) => entry.name).sort().reverse();
    if (names[0] && bytes.equals(await readFile(path.join(checkpoints, names[0])))) return { name: names[0], created: false };
    const name = `draft-${stamp()}-${identifier()}.json`;
    await writeFile(path.join(checkpoints, name), bytes, { flag: "wx", mode: 0o600 });
    for (const earlier of names.slice(keep - 1)) await rm(path.join(checkpoints, earlier));
    return { name, created: true };
  }

  async function prune({ kind = "backup", keep, confirmation } = {}) {
    if (confirmation !== "PRUNE" || !["backup", "handover"].includes(kind) ||
        !Number.isInteger(keep) || keep < 1 || keep > 200) {
      throw new Error("Choose an archive type and retain 1–200 copies. Type PRUNE to remove older local copies.");
    }
    const removed = [];
    for (const item of (await list()).filter((entry) => entry.kind === kind).slice(keep)) {
      await rm(path.join(folder, item.name));
      await rm(path.join(folder, `${item.name}.verified.json`), { force: true });
      removed.push(item.name);
    }
    return { kind, retained: keep, removed };
  }

  return { list, verify: exclusive(verify), create: exclusive(create), restore: exclusive(restore), checkpoint, prune: exclusive(prune) };
}
