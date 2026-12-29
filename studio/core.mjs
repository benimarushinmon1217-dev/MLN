import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { constants } from "node:fs";
import { access, lstat, mkdir, open, readFile, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const token = () => randomBytes(32).toString("hex");
export const digest = (value) => createHash("sha256").update(value).digest("hex");
export const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
export const contentPath = "src/content/approved.json";
export const shaPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
export const time = () => new Date().toISOString();

export class AtlasError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT" && fallback !== undefined) return fallback;
    throw error;
  }
}

export async function saveJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.${token().slice(0, 12)}.tmp`;
  try {
    await writeFile(temporary, json(value), { flag: "wx", mode: 0o600, flush: true });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

export function within(parent, target) {
  const left = process.platform === "win32" ? path.resolve(parent).toLowerCase() : path.resolve(parent);
  const right = process.platform === "win32" ? path.resolve(target).toLowerCase() : path.resolve(target);
  const relative = path.relative(left, right);
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`));
}

export async function privateState(root, configured) {
  if (configured && (typeof configured !== "string" || !path.isAbsolute(configured) || (process.platform === "win32" && path.parse(configured).root.length < 2) || /\p{Cc}/u.test(configured))) {
    throw new AtlasError("Set MLN_ATLAS_STATE to an absolute private directory.");
  }
  const local = path.join(root, ".atlas");
  const state = path.resolve(configured || local);
  const isLocal = process.platform === "win32" ? state.toLowerCase() === local.toLowerCase() : state === local;
  if (!isLocal && (within(root, state) || within(state, root))) {
    throw new AtlasError("Place Studio state in .atlas or an independent private directory.");
  }
  let actual;
  try {
    await mkdir(state, { recursive: true, mode: 0o700 });
    actual = await realpath(state);
  } catch (error) {
    throw new AtlasError(`Could not open the Studio state directory (${error.code ?? "filesystem error"}). Check MLN_ATLAS_STATE and folder permissions.`);
  }
  if (path.relative(state, actual)) throw new AtlasError("The Studio state directory must resolve to itself.");
  return actual;
}

export async function lockState(state) {
  const file = path.join(state, "state.lock");
  const owner = { pid: process.pid, token: token() };
  for (let attempt = 0; attempt < 2; attempt++) {
    let handle;
    try {
      handle = await open(file, "wx", 0o600);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const existing = await readJson(file, null).catch(() => null);
      if (!existing || !Number.isSafeInteger(existing.pid) || existing.pid <= 0) {
        throw new AtlasError("Studio is starting or its state lock needs inspection.", 409);
      }
      try {
        process.kill(existing.pid, 0);
      } catch (probe) {
        if (probe.code !== "ESRCH") throw probe;
        const again = await readJson(file, null).catch(() => null);
        if (again?.token === existing.token) await rm(file, { force: true });
        continue;
      }
      throw new AtlasError("Studio already has this state open.", 409);
    }
    try {
      await handle.writeFile(json(owner));
      await handle.sync();
    } finally {
      await handle.close();
    }
    return async () => {
      if ((await readJson(file, null).catch(() => null))?.token === owner.token) await rm(file, { force: true });
    };
  }
  throw new AtlasError("Could not acquire the Studio state lock.", 409);
}

export async function regularFile(base, relative) {
  const baseReal = await realpath(base);
  const target = path.resolve(baseReal, relative);
  if (!within(baseReal, target) || (process.platform === "win32" ? target.toLowerCase() === baseReal.toLowerCase() : target === baseReal)) {
    throw new AtlasError("Invalid file location.");
  }
  const linkInfo = await lstat(target);
  if (linkInfo.isSymbolicLink() || !linkInfo.isFile()) {
    throw new AtlasError("File must be regular and inside storage.");
  }
  const actual = await realpath(target);
  const same = process.platform === "win32" ? actual.toLowerCase() === target.toLowerCase() : actual === target;
  if (!same || !within(baseReal, actual)) {
    throw new AtlasError("File must be regular and inside storage.");
  }
  return actual;
}

export async function filesUnder(directory, prefix = "") {
  const entries = await readdir(path.join(directory, prefix), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new AtlasError(`Unexpected linked file in output: ${name}`);
    if (entry.isDirectory()) files.push(...await filesUnder(directory, name));
    if (entry.isFile()) files.push(name);
  }
  return files.sort();
}

export function secureHttps(value, { originOnly = false } = {}) {
  let url;
  try { url = new URL(value); } catch { throw new AtlasError("Enter a valid HTTPS URL."); }
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      (originOnly && (url.pathname !== "/" || url.search || url.hash))) {
    throw new AtlasError("Enter an HTTPS URL without credentials or a custom port.");
  }
  return url;
}

const secretEnvNames = ["ATLAS_CF_API_TOKEN", "ATLAS_CF_READ_TOKEN", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_KEY"];

export function cleanLog(value) {
  let output = String(value);
  for (const name of secretEnvNames) {
    const val = process.env[name];
    if (val && val.length >= 8) output = output.replaceAll(val, "[redacted]");
  }
  return output
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, "[redacted-private-key]")
    .replace(/https?:\/\/[^/@\s]+:[^/@\s]+@/gi, "https://[redacted]@")
    .replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]+|sb_secret_[A-Za-z0-9_-]+|cfut_[A-Za-z0-9_-]+)\b/g, "[redacted]")
    .replace(/\bv1\.0-[A-Za-z0-9._-]{16,}\b/g, "[redacted]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [redacted]")
    .replace(/(?:bearer|authorization|token|password|secret|api[_-]?key|cf[_-]?(?:api|read)?[_-]?token)\s*[:=]\s*[^\s"']+/gi, "[redacted]");
}

export async function command(file, args, { cwd, env, signal, timeout = 240_000, onLog, allow = [0], binary = false, maxOutput = 1_000_000 } = {}) {
  signal?.throwIfAborted();
  const combined = signal ? AbortSignal.any([signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout);
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    let binaryBytes = 0;
    const binaryParts = [];
    const child = spawn(file, args, { cwd, env, signal: combined, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const append = (previous, part) => {
      const string = part.toString("utf8");
      onLog?.(cleanLog(string));
      return (previous + string).slice(-maxOutput);
    };
    child.stdout.on("data", (part) => {
      if (!binary) { stdout = append(stdout, part); return; }
      binaryBytes += part.length;
      if (binaryBytes > maxOutput) child.kill();
      else binaryParts.push(part);
    });
    child.stderr.on("data", (part) => { stderr = append(stderr, part); });
    child.on("error", (error) => {
      if (error.name !== "AbortError") reject(error);
    });
    child.on("close", (code) => {
      if (combined.aborted) return reject(new AtlasError(signal?.aborted ? "Operation cancelled." : "Operation timed out.", 409));
      if (binaryBytes > maxOutput) return reject(new AtlasError("Command output exceeded the allowed size.", 413));
      if (!allow.includes(code)) {
        return reject(new AtlasError(cleanLog((stderr || stdout).trim()).slice(-2000) || `${path.basename(file)} exited with code ${code}.`, 409));
      }
      resolve({ code, stdout: binary ? Buffer.concat(binaryParts, binaryBytes) : stdout, stderr });
    });
  });
}

export function git(cwd, args, options = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^git_/i.test(key)));
  Object.assign(env, { GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "Never", GIT_OPTIONAL_LOCKS: "0" });
  return command("git", ["-c", "core.longpaths=true", "-c", "core.hooksPath=.git/atlas-disabled-hooks", "-c", "protocol.ext.allow=never", "-C", cwd, ...args], { ...options, cwd, env });
}

export function buildEnv(origin, preview = false) {
  const known = /^(path|pathext|systemroot|windir|comspec|temp|tmp|tmpdir|userprofile|appdata|localappdata|home|lang|lc_all|ci|number_of_processors|programfiles(?:\(x86\))?|programdata|npm_config_cache)$/i;
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => known.test(key)));
  return { ...env, NEXT_PUBLIC_SITE_URL: origin, NEXT_TELEMETRY_DISABLED: "1", MLN_ATLAS_PREVIEW: preview ? "1" : "0" };
}

export async function npm(cwd, args, options = {}) {
  const npmCli = process.env.npm_execpath || path.join(path.dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");
  if (process.platform === "win32" || process.env.npm_execpath) {
    await access(npmCli, constants.R_OK);
    return command(process.execPath, [npmCli, ...args], { ...options, cwd });
  }
  return command("npm", args, { ...options, cwd });
}
