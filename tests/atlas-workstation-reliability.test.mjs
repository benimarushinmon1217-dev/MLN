import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createBackupService } from "../studio/backup.mjs";
import { createJobs } from "../studio/jobs.mjs";
import { startStudio } from "../studio/server.mjs";
import { privateState } from "../studio/core.mjs";

const repository = fileURLToPath(new URL("../", import.meta.url));
const run = promisify(execFile);
const childEnv = (state) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:MLN_|ATLAS_|CF_|GIT_)/i.test(key))),
  MLN_ATLAS_STATE: state,
});

async function fixture(t) {
  const parent = await realpath(os.tmpdir());
  const temp = await mkdtemp(path.join(parent, "MLN workstation test "));
  t.after(async () => {
    if (path.dirname(temp) === parent && path.basename(temp).startsWith("MLN workstation test ") && await realpath(temp) === temp)
      await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const root = path.join(temp, "installation with spaces");
  const state = path.join(temp, "private state");
  await mkdir(root);
  return { temp, root, state };
}

async function installFixture(root) {
  for (const name of ["studio", "src/content", "src/lib", "scripts/public-files.mjs", "scripts/check-staging-samples.mjs", "scripts/check-staging-inputs.mjs", "scripts/check-staging-static-media.mjs", "hosting/static-media", "package.json", "Launch Content Studio.cmd"]) {
    const target = path.join(root, name);
    await mkdir(path.dirname(target), { recursive: true });
    await cp(path.join(repository, name), target, { recursive: true });
  }
  await symlink(path.join(repository, "node_modules"), path.join(root, "node_modules"), "junction");
}

function launch(root, state) {
  const child = spawn(process.execPath, ["studio/server.mjs"], { cwd: root, env: childEnv(state), windowsHide: true });
  let stderr = "";
  child.stderr.on("data", (data) => { stderr += data; });
  const ready = new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error("Studio startup timed out.")); }, 20000);
    child.stdout.on("data", (data) => {
      output += data;
      const match = /http:\/\/127\.0\.0\.1:\d+\/open\?grant=[a-f0-9]+/.exec(output);
      if (match) { clearTimeout(timer); resolve(match[0]); }
    });
    child.once("error", (error) => { clearTimeout(timer); reject(error); });
    child.once("exit", (code) => { clearTimeout(timer); reject(new Error("Studio exited " + code + ": " + stderr)); });
  });
  return { child, ready };
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill();
  await exited;
}

test("private state requires an absolute path and reports unusable destinations", async (t) => {
  const { temp, root } = await fixture(t);
  const moduleUrl = pathToFileURL(path.join(repository, "studio/core.mjs")).href;
  await assert.rejects(run(process.execPath, ["--input-type=module", "-e",
    "import {privateState} from " + JSON.stringify(moduleUrl) + "; await privateState(" + JSON.stringify(root) + ", 'relative state');"],
  { cwd: temp }), /absolute/i);
  const file = path.join(temp, "not a directory");
  await writeFile(file, "unchanged");
  await assert.rejects(privateState(root, file), /Studio state directory.*permissions/i);
  assert.equal(await readFile(file, "utf8"), "unchanged");
});

test("private state accepts the local .atlas path with Windows casing", async (t) => {
  const { root } = await fixture(t);
  const canonicalRoot = await realpath(root);
  const local = path.join(canonicalRoot, ".atlas");
  const configured = process.platform === "win32" ? path.join(canonicalRoot.toUpperCase(), ".ATLAS") : local;
  const actual = await privateState(canonicalRoot, configured);
  const expected = await realpath(local);
  assert.equal(process.platform === "win32" ? actual.toLowerCase() : actual, process.platform === "win32" ? expected.toLowerCase() : expected);
});

test("an unavailable backup destination leaves the last verified archive intact", async (t) => {
  const { temp, root, state } = await fixture(t);
  await mkdir(state);
  await writeFile(path.join(root, "README.md"), "Disposable source.");
  const backups = createBackupService({ root, state });
  const archive = await backups.create({ kind: "handover" });
  await assert.rejects(backups.create({ kind: "handover", destination: path.join(temp, "missing drive") }), /existing directory/i);
  assert.equal((await backups.verify({ name: archive.name })).name, archive.name);
});

test("setup reports a missing Git installation", async (t) => {
  const { temp, state } = await fixture(t);
  const env = childEnv(state);
  for (const key of Object.keys(env)) if (/^path$/i.test(key)) delete env[key];
  env.PATH = temp;
  await assert.rejects(run(process.execPath, [path.join(repository, "studio/workstation.mjs"), "setup"],
    { cwd: temp, env, windowsHide: true }), /Git.*(PATH|installed)/i);
});

test("a copied installation starts on loopback and recovers its private draft after interruption", async (t) => {
  const { root, state } = await fixture(t);
  await installFixture(root);
  await run(process.execPath, ["studio/workstation.mjs", "setup"], { cwd: root, env: childEnv(state), windowsHide: true });
  let instance = launch(root, state);
  try {
    let url = await instance.ready;
    const origin = new URL(url).origin;
    assert.equal(new URL(origin).hostname, "127.0.0.1");
    assert.equal((await fetch(origin + "/api/draft")).status, 401);
    let response = await fetch(url, { redirect: "manual" });
    assert.equal(response.status, 303);
    let cookie = response.headers.get("set-cookie").split(";")[0];
    const draft = await fetch(origin + "/api/draft", { headers: { Cookie: cookie } }).then((r) => r.json());
    draft.content.products[0].name = "Disposable private edit";
    response = await fetch(origin + "/api/draft", { method: "POST", headers: {
      Cookie: cookie, Origin: origin, "Content-Type": "application/json",
    }, body: JSON.stringify({ revision: draft.revision, content: draft.content, decisions: {} }) });
    assert.equal(response.status, 200);
    await stop(instance.child);
    instance = launch(root, state);
    url = await instance.ready;
    response = await fetch(url, { redirect: "manual" });
    cookie = response.headers.get("set-cookie").split(";")[0];
    const recovered = await fetch(new URL("/api/draft", url), { headers: { Cookie: cookie } }).then((r) => r.json());
    assert.equal(recovered.content.products[0].name, "Disposable private edit");
    assert.equal(recovered.base.products[0].name, draft.base.products[0].name);
  } finally {
    await stop(instance.child);
  }
  // The programmatic shutdown releases the lock without terminating the process.
  const studio = await startStudio({ root, state });
  await studio.close();
  await assert.rejects(access(path.join(state, "state.lock")), { code: "ENOENT" });
});

test("interrupted jobs remain visible after restart and do not block new work", async (t) => {
  const { state } = await fixture(t);
  await mkdir(state);
  await writeFile(path.join(state, "outcomes.json"), JSON.stringify([{ id: "old", operation: "fixture", state: "running" }]));
  const jobs = createJobs(state);
  assert.equal((await jobs.list()).outcomes[0].state, "interrupted");
  jobs.start("new fixture", async () => "done");
  await jobs.wait();
  const outcomes = (await jobs.list()).outcomes;
  assert.equal(outcomes[0].state, "succeeded");
  assert.equal(outcomes[1].state, "interrupted");
});
test("Windows launcher works from a different directory with spaces and reports missing dependencies", { skip: process.platform !== "win32" }, async (t) => {
  const { temp, root } = await fixture(t);
  await cp(path.join(repository, "Launch Content Studio.cmd"), path.join(root, "Launch Content Studio.cmd"));
  await mkdir(path.join(root, "node_modules", "next"), { recursive: true });
  await mkdir(path.join(root, "studio"));
  await writeFile(path.join(root, "node_modules", "next", "package.json"), "{}");
  await writeFile(path.join(root, "studio", "server.mjs"), 'console.log(JSON.stringify({cwd:process.cwd(),args:process.argv.slice(2)}));');
  const launchCommand = () => new Promise((resolve, reject) => {
    const child = spawn("cmd.exe", ["/d", "/c", "call", "Launch Content Studio.cmd"], {
      cwd: temp, windowsHide: true, env: { ...process.env, NODE_MAJOR: "999" }, stdio: ["pipe", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (data) => { output += data; });
    child.stderr.on("data", (data) => { output += data; });
    child.once("error", reject);
    child.once("close", (code) => resolve({ code, output }));
    child.stdin.end("\r\n");
  });
  // Invoke by absolute path so the caller's working directory differs from the installation.
  const commandFile = path.join(temp, "Launch Content Studio.cmd");
  await writeFile(commandFile, '@call "installation with spaces\\Launch Content Studio.cmd"\r\n@exit /b %errorlevel%\r\n');
  const success = await launchCommand();
  assert.equal(success.code, 0, success.output);
  assert.ok(success.output.includes(JSON.stringify({ cwd: root, args: ["--open"] })), success.output);
  await writeFile(path.join(root, "studio", "server.mjs"), "process.exit(7);");
  const failed = await launchCommand();
  assert.equal(failed.code, 7, failed.output);
  assert.match(failed.output, /exited with code 7/i);
  await rm(path.join(root, "node_modules", "next", "package.json"));
  const missing = await launchCommand();
  assert.equal(missing.code, 1, missing.output);
  assert.match(missing.output, /dependencies are not installed[\s\S]*npm ci/i);
});
