import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { contentPath, git, saveJson } from "../studio/core.mjs";
import { createDraftStore, projection } from "../studio/drafts.mjs";
import { startStudio } from "../studio/server.mjs";
import { createSchedules } from "../studio/schedules.mjs";
import { createSync } from "../studio/sync.mjs";

const content = JSON.parse(await readFile(new URL("../src/content/approved.json", import.meta.url), "utf8"));

async function fixture(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "mln-atlas-studio-"));
  t.after(() => rm(directory, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(directory, "source");
  const state = path.join(directory, "private");
  await mkdir(root);
  await saveJson(path.join(root, contentPath), content);
  return { root, state };
}

test("draft revision checks prevent stale writes and only selected records qualify for approval", async (t) => {
  const { root, state } = await fixture(t);
  const store = createDraftStore({ root, state });
  const initial = await store.get();
  const updated = structuredClone(initial.content);
  updated.products[0].name = "Private sentinel from fixture";
  const key = `products/${updated.products[0].id}`;
  const saved = await store.save({ revision: 0, content: updated, decisions: { [key]: "draft" } });
  assert.equal(projection(saved).products[0].name, initial.base.products[0].name);
  assert.equal(projection(saved, true).products[0].name, updated.products[0].name);
  await assert.rejects(() => store.save({ revision: 0, content: updated, decisions: {} }), /newer draft/);
  const ready = await store.save({ revision: 1, content: updated, decisions: { [key]: "ready" } });
  assert.equal(projection(ready).products[0].name, updated.products[0].name);
  const restored = await store.restoreCheckpoint(1, 2, "RESTORE DRAFT");
  assert.equal(restored.decisions[key], "draft");
});

test("Studio binds to IPv4 loopback, honors the canonical Host, authenticates once, and checks mutation origin", async (t) => {
  const studio = await startStudio(await fixture(t));
  t.after(() => studio.close());
  const url = new URL(studio.origin);
  assert.equal(url.hostname, "127.0.0.1");
  const wrongHost = await new Promise((resolve, reject) => {
    http.get(`${studio.origin}/api/draft`, { headers: { Host: `localhost:${url.port}` } }, (response) => {
      response.resume(); resolve(response.statusCode);
    }).on("error", reject);
  });
  assert.equal(wrongHost, 403);
  assert.equal((await fetch(`${studio.origin}/api/draft`)).status, 401);
  const redeemed = await fetch(studio.loginUrl, { redirect: "manual" });
  const cookie = redeemed.headers.get("set-cookie").split(";")[0];
  assert.equal(redeemed.status, 303);
  assert.match(redeemed.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
  assert.equal((await fetch(studio.loginUrl, { redirect: "manual" })).status, 401);
  const page = await fetch(`${studio.origin}/`, { headers: { Cookie: cookie } });
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal((await fetch(`${studio.origin}/api/draft`, { headers: { Cookie: cookie } })).status, 200);
  const requestJob = (origin, action) => fetch(`${studio.origin}/api/jobs`, { method: "POST",
    headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ operation: action }) });
  assert.equal((await requestJob("https://example.invalid", "validate")).status, 403);
  assert.equal((await requestJob(studio.origin, "custom-command")).status, 404);
  assert.equal((await requestJob(studio.origin, "validate")).status, 202);
  await studio.close();
});

test("schedules pin the exact revision, accept explicit offsets, enforce cancellation and execute once", async (t) => {
  const { state } = await fixture(t);
  const revision = "a".repeat(40);
  const origin = "https://example.invalid";
  let clock = Date.parse("2026-12-12T09:00:00Z");
  let calls = 0;
  const publishing = { readReview: async () => ({ revision, origin }), deploy: async () => { calls++; return { state: "git-accepted" }; } };
  const config = { read: async () => ({ siteOrigin: origin, deploymentMode: "simulated", productionBranch: "main", simulationRemote: "disposable" }) };
  const schedule = createSchedules({ state, publishing, config, now: () => clock });
  const request = { releaseId: "release-one", when: "2026-12-12T17:05:00+08:00", confirmation: "SCHEDULE release-one" };
  await assert.rejects(() => schedule.add({ ...request, when: "2027-02-30T17:05:00+08:00" }), /future date/);
  const first = await schedule.add(request);
  assert.equal(first.when, "2026-12-12T09:05:00.000Z");
  await assert.rejects(() => schedule.add(request), /already/);
  await assert.rejects(() => schedule.cancel({ id: first.id, confirmation: "CANCEL" }), /exact/);
  await schedule.cancel({ id: first.id, confirmation: `CANCEL ${first.id}` });
  await schedule.add(request);
  assert.deepEqual(await schedule.tick(), []);
  clock = Date.parse(first.when);
  assert.equal((await schedule.tick())[0].state, "succeeded");
  assert.deepEqual(await schedule.tick(), []);
  assert.equal(calls, 1);
});

test("independent workstations exchange an encrypted Git draft and preserve competing offline edits", async (t) => {
  const fixtureState = await fixture(t);
  const root = fixtureState.root;
  const remote = path.join(path.dirname(fixtureState.state), "bare-private.git");
  await mkdir(remote);
  await git(remote, ["init", "--bare", "--quiet"]);
  const config = { read: async () => ({ draftRemote: remote }) };
  const media = { exportDraftMedia: async () => [], importDraftMedia: async () => [] };
  function create(state) {
    const drafts = createDraftStore({ root, state });
    return { drafts, sync: createSync({ state, config, drafts, media }) };
  }
  const author = create(fixtureState.state);
  const reader = create(path.join(path.dirname(remote), "private-two"));
  const key = "Disposable atlas password 8c41";
  const update = async (operator, title) => {
    const current = await operator.drafts.get();
    current.content.company.title = title;
    return operator.drafts.save(current);
  };
  await update(author, "PRIVATE_AUTHOR_FIXTURE_51c");
  const sent = await author.sync.sync({ revision: 1, password: key });
  assert.equal(sent.action, "uploaded");
  const tree = (await git(remote, ["ls-tree", "--name-only", sent.revision])).stdout.trim();
  assert.equal(tree, "draft.atlas-encrypted");
  const { stdout } = await git(remote, ["show", `${sent.revision}:draft.atlas-encrypted`], { binary: true });
  assert.ok(!stdout.includes("PRIVATE_AUTHOR_FIXTURE_51c"));
  assert.equal((await reader.sync.sync({ revision: 0, password: key })).action, "downloaded");
  assert.equal((await reader.drafts.get()).content.company.title, "PRIVATE_AUTHOR_FIXTURE_51c");
  await update(reader, "Competing local fixture");
  await update(author, "Competing remote fixture");
  await author.sync.sync({ revision: 2, password: key });
  await assert.rejects(reader.sync.sync({ revision: 2, password: key }), /incoming drafts have edits/);
  assert.equal((await reader.drafts.get()).content.company.title, "Competing local fixture");
});
