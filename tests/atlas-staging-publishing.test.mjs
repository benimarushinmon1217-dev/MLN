import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { contentPath, digest, git, json, saveJson } from "../studio/core.mjs";
import { projection } from "../studio/drafts.mjs";
import { createPublishing } from "../studio/publishing.mjs";

const identity = ["-c", "user.name=Local fixture", "-c", "user.email=fixture@localhost", "-c", "commit.gpgsign=false"];

test("staging Git simulation accepts only reviewed revisions and restores by fast-forward", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mln-studio-staging-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const state = path.join(dir, "private");
  const remote = path.join(dir, "staging.git");
  const releases = path.join(state, "releases");
  const firstId = "1111111111111111";
  const restoreId = "2222222222222222";
  const work = path.join(releases, firstId, "work");
  await mkdir(work, { recursive: true });
  await mkdir(remote);
  await git(remote, ["init", "--quiet", "--bare"]);
  await git(work, ["init", "--quiet", "--initial-branch=atlas-approved"]);
  const commit = async (value) => {
    await writeFile(path.join(work, "content.txt"), value);
    await git(work, ["add", "content.txt"]);
    await git(work, [...identity, "commit", "--quiet", "-m", "Fixture revision"]);
    return (await git(work, ["rev-parse", "HEAD"])).stdout.trim();
  };
  const base = await commit("previous");
  const revision = await commit("approved");
  let mode = "disabled";
  const settings = () => ({ siteOrigin: "https://mln-staging.pages.dev", deploymentMode: mode,
    productionBranch: "main", simulationRemote: remote });
  const publishing = createPublishing({ root: work, state, config: { read: async () => settings() } });
  const review = { id: firstId, state: "local", base, revision, origin: settings().siteOrigin };
  await saveJson(path.join(releases, firstId, "review.json"), review);
  await saveJson(path.join(releases, "promotion.json"), { id: firstId, revision, base });
  const deploy = (id) => publishing.deploy({ id, confirmation: `DEPLOY ${id}` });
  const remoteHead = async () => (await git(remote, ["rev-parse", "refs/heads/main"])).stdout.trim();
  await assert.rejects(deploy(firstId), /Deployment is disabled/);
  mode = "simulated";
  await assert.rejects(() => publishing.deploy({ id: firstId, confirmation: "DEPLOY" }), /Enter DEPLOY/);
  assert.equal((await deploy(firstId)).state, "git-accepted");
  assert.equal(await remoteHead(), revision);
  assert.equal((await deploy(firstId)).revision, revision);

  const reviewPath = path.join(releases, firstId, "review.json");
  const gitAccepted = await publishing.readReview(firstId);
  gitAccepted.deployment = { mode: "git", branch: "main" };
  gitAccepted.liveTargets = [{ route: "/", status: 200, digest: "expected" }];
  await saveJson(reviewPath, gitAccepted);
  const savedReadToken = process.env.ATLAS_CF_READ_TOKEN;
  delete process.env.ATLAS_CF_READ_TOKEN;
  try {
    const publicCheck = await publishing.observe({ id: firstId }, {
      live: async () => ({ verified: true, checks: [{ route: "/", status: 200, okay: true }] }),
    });
    assert.equal(publicCheck.state, "live-verified");
    assert.equal(publicCheck.live.verificationMethod, "public-content");
    assert.equal(publicCheck.provider, undefined);

    const withoutTargets = await publishing.readReview(firstId);
    withoutTargets.liveTargets = [];
    await saveJson(reviewPath, withoutTargets);
    const notVerified = await publishing.observe({ id: firstId }, {
      live: async () => { throw new Error("A release with no fingerprints must not be checked."); },
    });
    assert.equal(notVerified.state, "git-accepted");
    assert.equal(notVerified.live.verified, false);
    assert.match(notVerified.live.unavailable, /no recorded public-route fingerprints/);
  } finally {
    if (savedReadToken === undefined) delete process.env.ATLAS_CF_READ_TOKEN;
    else process.env.ATLAS_CF_READ_TOKEN = savedReadToken;
  }

  const failed = await publishing.observe({ id: firstId }, { provider: async () => ({ id: "fixture", status: "failure" }) });
  assert.equal(failed.state, "remote-failed");
  assert.equal(await remoteHead(), revision);
  const verified = await publishing.observe({ id: firstId }, {
    provider: async () => ({ id: "fixture", status: "success" }),
    live: async () => ({ verified: true, checks: [] }),
  });
  assert.equal(verified.state, "live-verified");

  const restored = await commit("previous");
  const restoreWork = path.join(releases, restoreId, "work");
  await mkdir(path.dirname(restoreWork), { recursive: true });
  const restoreBundle = path.join(dir, "restore.bundle");
  await git(work, ["bundle", "create", restoreBundle, "refs/heads/atlas-approved"]);
  await mkdir(restoreWork, { recursive: true });
  await git(restoreWork, ["init", "--quiet"]);
  await git(restoreWork, ["bundle", "unbundle", restoreBundle]);
  await git(restoreWork, ["update-ref", "refs/heads/atlas-approved", restored]);
  await git(restoreWork, ["checkout", "--quiet", "--detach", restored]);
  await saveJson(path.join(releases, restoreId, "review.json"), {
    id: restoreId, state: "local", base: revision, revision: restored, origin: settings().siteOrigin,
  });
  await saveJson(path.join(releases, "promotion.json"), { id: restoreId, revision: restored, base: revision });
  assert.equal((await deploy(restoreId)).state, "git-accepted");
  assert.equal(await remoteHead(), restored);
  assert.equal((await git(remote, ["show", `${restored}:content.txt`])).stdout, "previous");
  assert.equal((await git(remote, ["rev-parse", restored + "^"])).stdout.trim(), revision);
});

test("private drafts stay out of the approved projection and mismatched bases stop preparation", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mln-studio-base-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(dir, "source");
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  await git(root, ["init", "--quiet", "--initial-branch=main"]);
  const base = { schemaVersion: 1, products: [{ id: "one", name: "Approved" }], services: [], bulletins: [], resources: [] };
  await saveJson(path.join(root, contentPath), base);
  await git(root, ["add", "--all"]);
  await git(root, [...identity, "commit", "--quiet", "-m", "Fixture base"]);
  const content = structuredClone(base);
  content.products[0].name = "Private draft";
  const workspace = { base, content, baseDigest: digest(json(base)), decisions: { "products/one": "draft" } };
  assert.equal(projection(workspace).products[0].name, "Approved");
  assert.equal(projection(workspace, true).products[0].name, "Private draft");
  workspace.baseDigest = digest("different base");
  const publishing = createPublishing({ root, state: path.join(dir, "private"),
    drafts: { get: async () => workspace }, config: { read: async () => ({ releaseRef: "HEAD" }) } });
  await assert.rejects(() => publishing.prepare(), /approved source differs/);
});
test("release approval rejects a changed staged tree without promoting it", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mln-studio-review-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const state = path.join(dir, "private");
  const id = "3333333333333333";
  const release = path.join(state, "releases", id);
  const work = path.join(release, "work");
  await mkdir(work, { recursive: true });
  await git(work, ["init", "--quiet", "--initial-branch=main"]);
  await saveJson(path.join(work, "content.json"), { title: "Approved" });
  await git(work, ["add", "content.json"]);
  await git(work, [...identity, "commit", "--quiet", "-m", "Fixture base"]);
  const base = (await git(work, ["rev-parse", "HEAD"])).stdout.trim();
  const tree = (await git(work, ["write-tree"])).stdout.trim();
  const root = path.join(dir, "source");
  const approved = { title: "Approved" };
  await saveJson(path.join(root, contentPath), approved);
  const workspace = { baseDigest: digest(json(approved)) };
  await saveJson(path.join(release, "private.json"), { workspace, candidate: {} });
  await saveJson(path.join(release, "review.json"), { id, state: "ready", base, tree });
  await saveJson(path.join(work, "content.json"), { title: "Unauthorized edit" });
  await git(work, ["add", "content.json"]);
  const publishing = createPublishing({ root, state, drafts: { get: async () => workspace } });
  await assert.rejects(() => publishing.approve({ id, confirmation: `PUBLISH ${id}` }), /staged Git tree changed/);
  assert.equal((await publishing.readReview(id)).state, "ready");
  assert.equal((await git(work, ["rev-parse", "HEAD"])).stdout.trim(), base);
});
