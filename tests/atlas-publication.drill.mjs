import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { contentPath, git, readJson, regularFile, saveJson } from "../studio/core.mjs";
import { createServices } from "../studio/server.mjs";
import { inspectExport } from "../studio/health.mjs";
import { serveDirectory } from "../studio/static.mjs";
import { stageInstalledDependencies } from "../studio/publishing.mjs";

const [scratch, record] = process.argv.slice(2);
if (!scratch || !record || !path.isAbsolute(scratch) || !path.isAbsolute(record)) throw new Error("Provide an absolute scratch directory and evidence file.");
const checkout = fileURLToPath(new URL("../", import.meta.url));
const directory = await mkdtemp(path.join(scratch, "atlas-publication-"));
const root = path.join(directory, "source");
const remote = path.join(directory, "deployment.git");
const privateRemote = path.join(directory, "drafts.git");
const origin = "https://atlas-disposable-mln.invalidfixture.com";
const started = Date.now();
const checks = [];
const hooks = { onLog: (line) => process.stdout.write(line) };
const sentinel = "ATLAS_UNAPPROVED_SENTINEL_64f58cf3";
const passphrase = "Transient draft drill key 52a7";
let report;

try {
  await mkdir(root);
  const { stdout } = await git(checkout, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
  for (const name of new Set(stdout.split("\0").filter(Boolean))) {
    if (/^\.env(?!\.example$)|\.(?:pem|key|pfx)$/i.test(name)) continue;
    const source = await regularFile(checkout, name).catch((error) => { if (error.code !== "ENOENT") throw error; return null; });
    if (!source) continue;
    const target = path.join(root, name);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
  }
  await git(root, ["init", "--quiet", "--initial-branch=main"]);
  await git(root, ["add", "--all"]);
  await git(root, ["-c", "user.name=Atlas Drill", "-c", "user.email=atlas-drill@localhost", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Disposable showroom baseline"]);
  const baseline = (await git(root, ["rev-parse", "HEAD"])).stdout.trim();
  await stageInstalledDependencies(checkout, root, hooks);
  for (const destination of [remote, privateRemote]) {
    await mkdir(destination);
    await git(destination, ["init", "--bare", "--quiet"]);
  }
  const primary = await createServices({ root, state: path.join(directory, "operator-one") });
  const second = await createServices({ root, state: path.join(directory, "operator-two") });
  await primary.config.write({ siteOrigin: origin, deploymentMode: "simulated", simulationRemote: remote, draftRemote: privateRemote });
  await second.config.write({ draftRemote: privateRemote });
  const createPng = (background) => sharp({ create: { width: 64, height: 48, channels: 3, background } }).png().toBuffer();
  const privatePng = await createPng("#cc7799");
  const publicPng = await createPng("#1177bb");
  const hidden = await primary.media.upload({ name: "hidden-asset.png", mime: "image/png", data: privatePng.toString("base64"), alt: sentinel, category: "Fixture" });
  const visible = await primary.media.upload({ name: "selected-fixture.png", mime: "image/png", data: publicPng.toString("base64"), alt: "Approved lab image", category: "Fixture" });
  let draft = await primary.drafts.get();
  draft.content.bulletins.push({ id: "private-fixture", slug: "private-fixture", title: sentinel, shortDescription: sentinel,
    category: "Lab fixture", publicationDate: "2026-12-01", image: { src: hidden.src, alt: sentinel }, featured: false, isDemo: false });
  draft = await primary.drafts.save({ revision: draft.revision, content: draft.content, decisions: { "bulletins/private-fixture": "draft" } });
  const uploaded = await primary.sync.sync({ password: passphrase, revision: draft.revision });
  assert.equal(uploaded.action, "uploaded");
  const remoteFiles = (await git(privateRemote, ["ls-tree", "--name-only", uploaded.revision])).stdout.trim();
  assert.equal(remoteFiles, "draft.atlas-encrypted");
  const { stdout: ciphertext } = await git(privateRemote, ["show", `${uploaded.revision}:draft.atlas-encrypted`], { binary: true });
  assert.equal(ciphertext.includes(sentinel), false);
  const downloaded = await second.sync.sync({ password: passphrase, revision: 0 });
  assert.equal(downloaded.action, "downloaded");
  const localTwo = await second.drafts.get();
  assert.equal(localTwo.content.bulletins.at(-1).title, sentinel);
  assert.ok((await second.media.list(localTwo.content)).some((item) => item.id === hidden.id));
  localTwo.content.company.title = "Offline editor two";
  const competing = await second.drafts.save({ revision: localTwo.revision, content: localTwo.content, decisions: localTwo.decisions });
  draft.content.company.title = "Offline editor one";
  draft = await primary.drafts.save({ revision: draft.revision, content: draft.content, decisions: draft.decisions });
  await primary.sync.sync({ password: passphrase, revision: draft.revision });
  await assert.rejects(() => second.sync.sync({ password: passphrase, revision: competing.revision }), /incoming drafts have edits/);
  assert.equal((await second.drafts.get()).content.company.title, "Offline editor two");
  checks.push("Both workstation drafts stayed private; Git transferred encrypted content and media, and competing offline edits were preserved.");

  const product = draft.content.products[0];
  const key = `products/${product.id}`;
  const originalName = product.name;
  product.name = "";
  draft = await primary.drafts.save({ revision: draft.revision, content: draft.content, decisions: { ...draft.decisions, [key]: "ready" } });
  await assert.rejects(() => primary.publishing.prepare(), /name/);
  product.name = `${originalName} (disposable acceptance fixture)`;
  product.image = { src: visible.src, alt: "Approved lab image" };
  draft = await primary.drafts.save({ revision: draft.revision, content: draft.content, decisions: draft.decisions });
  await saveJson(path.join(root, "unrelated-local-note.json"), { fixture: "Primary working tree change" });
  const prepared = await primary.publishing.prepare({}, hooks);
  assert.equal(prepared.state, "ready");
  assert.equal(prepared.base, baseline);
  assert.ok(prepared.diff.includes("disposable acceptance fixture"));
  assert.ok(!prepared.diff.includes(sentinel));
  await assert.rejects(() => primary.publishing.approve({ id: prepared.id, confirmation: "PUBLISH" }), /Enter PUBLISH/);
  const release = await primary.publishing.approve({ id: prepared.id, confirmation: `PUBLISH ${prepared.id}` }, hooks);
  assert.equal(release.state, "local");
  assert.equal((await git(root, ["rev-parse", "HEAD"])).stdout.trim(), baseline);
  const work = path.join(primary.state, "releases", release.id, "work");
  const exportPath = path.join(work, "out");
  const approvedDocument = await readJson(path.join(work, contentPath));
  const inspected = await inspectExport(exportPath, { content: approvedDocument, origin, sentinels: [sentinel, hidden.id, privatePng] });
  assert.deepEqual(inspected.issues, []);
  const site = await serveDirectory(exportPath);
  try {
    assert.match(await (await fetch(`${site.origin}/products/${product.slug}/`)).text(), /disposable acceptance fixture/);
    assert.equal((await fetch(`${site.origin}${visible.src}`)).status, 200);
    assert.equal((await fetch(`${site.origin}/bulletin/private-fixture/`)).status, 404);
    assert.equal((await fetch(`${site.origin}${hidden.src}`)).status, 404);
    assert.equal((await fetch(`${site.origin}/studio/`)).status, 404);
  } finally { await site.close(); }
  checks.push(`Reviewed and approved a real static export (${inspected.count} files); public content and media served, private text/bytes/media and Studio stayed absent.`);

  const accepted = await primary.publishing.deploy({ id: release.id, confirmation: `DEPLOY ${release.id}` }, hooks);
  assert.equal(accepted.state, "git-accepted");
  assert.equal((await git(remote, ["rev-parse", "refs/heads/main"])).stdout.trim(), release.revision);
  assert.equal((await primary.publishing.deploy({ id: release.id, confirmation: `DEPLOY ${release.id}` })).revision, release.revision);
  const failed = await primary.publishing.observe({ id: release.id }, { provider: async () => ({ id: "mock-build", status: "failure" }) });
  assert.equal(failed.state, "remote-failed");
  const verified = await primary.publishing.observe({ id: release.id }, { provider: async () => ({ id: "mock-build", status: "success" }), live: async () => ({ verified: true, checks: [{ route: "/", status: 200, okay: true }] }) });
  assert.equal(verified.state, "live-verified");
  checks.push("Simulated deployment accepted the exact approved commit, retried idempotently, and recorded mocked provider failure, success and live verification separately.");

  const rollback = await primary.publishing.prepare({ restoreId: release.id }, hooks);
  const restored = await primary.publishing.approve({ id: rollback.id, confirmation: `PUBLISH ${rollback.id}` }, hooks);
  assert.equal(restored.base, release.revision);
  const restoredContent = await readJson(path.join(primary.state, "releases", restored.id, "work", contentPath));
  assert.equal(restoredContent.products[0].name, originalName);
  const scheduled = await primary.schedules.add({ releaseId: restored.id, when: new Date(Date.now() + 900).toISOString(), confirmation: `SCHEDULE ${restored.id}` });
  assert.equal(scheduled.revision, restored.revision);
  await new Promise((resolve) => setTimeout(resolve, 1100));
  assert.equal((await primary.schedules.tick(hooks))[0].state, "succeeded");
  assert.deepEqual(await primary.schedules.tick(), []);
  assert.equal((await git(remote, ["rev-parse", "refs/heads/main"])).stdout.trim(), restored.revision);
  checks.push("Previous approved content was restored as a new commit and deployed by the exact-revision schedule once to the disposable bare remote.");
  report = { passed: true, durationMs: Date.now() - started, checks, baseline, publication: release.revision, rollback: restored.revision, exportFiles: inspected.count, exportBytes: inspected.bytes };
} catch (error) {
  report = { passed: false, durationMs: Date.now() - started, checks, error: error.message, workspace: directory };
  throw error;
} finally {
  await saveJson(record, report);
  if (report.passed && path.dirname(directory) === path.resolve(scratch)) await rm(directory, { recursive: true, force: true, maxRetries: 3 });
}
console.log(await readFile(record, "utf8"));
