import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { contentPath, git, saveJson } from "../studio/core.mjs";
import { createDraftStore, projection } from "../studio/drafts.mjs";
import { startStudio } from "../studio/server.mjs";
import { createSchedules } from "../studio/schedules.mjs";
import { createSync } from "../studio/sync.mjs";
import { inspectReferences } from "../src/content/schema.mjs";

const content = JSON.parse(await readFile(new URL("../src/content/approved.json", import.meta.url), "utf8"));
const repository = fileURLToPath(new URL("../", import.meta.url));

async function fixture(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "mln-atlas-studio-"));
  t.after(() => rm(directory, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(directory, "source");
  const state = path.join(directory, "private");
  await mkdir(root);
  await mkdir(path.join(root, "public"));
  const media = new Set();
  for (const { kind, target } of inspectReferences(content)) {
    const match = kind === "asset" && /^\/media\/([a-f0-9]{64})(-sm|-thumb)?\.(webp|pdf|mp4)$/u.exec(target);
    if (!match) continue;
    media.add(target);
    if (match[3] === "webp" && !match[2]) {
      media.add(`/media/${match[1]}-sm.webp`);
      media.add(`/media/${match[1]}-thumb.webp`);
    }
  }
  for (const source of media) {
    const relative = source.slice(1).split("/").join(path.sep);
    const destination = path.join(root, "public", relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(path.join(repository, "public", relative), destination);
  }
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

test("concurrent job status polling cannot interrupt adjacent Studio operations", async (t) => {
  const studio = await startStudio(await fixture(t));
  t.after(() => studio.close());
  const redeemed = await fetch(studio.loginUrl, { redirect: "manual" });
  const cookie = redeemed.headers.get("set-cookie").split(";")[0];
  const headers = { Cookie: cookie, Origin: studio.origin, "Content-Type": "application/json" };
  let polling = true;
  let reads = 0;
  const pollingErrors = [];
  const poller = async () => {
    while (polling) {
      try {
        const response = await fetch(`${studio.origin}/api/jobs`, { headers: { Cookie: cookie } });
        if (response.status !== 200) throw new Error(`Job polling returned HTTP ${response.status}.`);
        await response.json();
        reads++;
      } catch (error) {
        pollingErrors.push(error.message);
        return;
      }
    }
  };
  const pollers = Array.from({ length: 4 }, () => poller());
  try {
    for (const operation of ["validate", "references", "validate"]) {
      const startDeadline = Date.now() + 5_000;
      let response;
      let started;
      do {
        response = await fetch(`${studio.origin}/api/jobs`, { method: "POST", headers,
          body: JSON.stringify({ operation }) });
        started = await response.json();
        if (response.status !== 409) break;
        await new Promise((resolve) => setTimeout(resolve, 10));
      } while (Date.now() < startDeadline);
      assert.equal(response.status, 202, JSON.stringify(started));
      const { id } = started;
      const deadline = Date.now() + 10_000;
      let outcome;
      while (Date.now() < deadline) {
        const list = await fetch(`${studio.origin}/api/jobs`, { headers: { Cookie: cookie } }).then((item) => item.json());
        outcome = list.outcomes.find((item) => item.id === id) ?? (list.current?.id === id ? list.current : undefined);
        if (outcome && outcome.state !== "running") break;
        await new Promise((resolve) => setTimeout(resolve, 1));
      }
      assert.ok(outcome && outcome.state !== "running", `Studio did not finish ${operation}.`);
      assert.equal(outcome.state, "succeeded", `${operation}: ${outcome.error}`);
    }
  } finally {
    polling = false;
    await Promise.allSettled(pollers);
    await studio.close();
  }
  assert.ok(reads > 0);
  assert.deepEqual(pollingErrors, []);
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

test("ATLAS 2.0 favicon, checkpoint history, and draft validation endpoints enforce auth and avoid host paths", async (t) => {
  const { root, state } = await fixture(t);
  const studio = await startStudio({ root, state });
  t.after(() => studio.close());

  assert.equal((await fetch(`${studio.origin}/api/drafts/checkpoints`)).status, 401);
  assert.equal((await fetch(`${studio.origin}/api/draft/validation`)).status, 401);
  assert.equal((await fetch(`${studio.origin}/favicon.ico`)).status, 401);

  const redeemed = await fetch(studio.loginUrl, { redirect: "manual" });
  const cookie = redeemed.headers.get("set-cookie").split(";")[0];
  const headers = { Cookie: cookie, Origin: studio.origin, "Content-Type": "application/json" };

  const favicon = await fetch(`${studio.origin}/favicon.ico`, { headers: { Cookie: cookie } });
  assert.ok([200, 204].includes(favicon.status), `Expected 200 or 204 for authenticated /favicon.ico, got ${favicon.status}`);

  const initialDraft = await fetch(`${studio.origin}/api/draft`, { headers: { Cookie: cookie } }).then((r) => r.json());
  const firstEdit = structuredClone(initialDraft.content);
  firstEdit.company.tagline = "Checkpoint Alpha";
  const savedOne = await fetch(`${studio.origin}/api/draft`, {
    method: "POST",
    headers,
    body: JSON.stringify({ revision: initialDraft.revision, content: firstEdit, decisions: { company: "draft" } }),
  }).then((r) => r.json());

  const secondEdit = structuredClone(savedOne.content);
  secondEdit.company.tagline = "Checkpoint Beta";
  const savedTwo = await fetch(`${studio.origin}/api/draft`, {
    method: "POST",
    headers,
    body: JSON.stringify({ revision: savedOne.revision, content: secondEdit, decisions: { company: "draft" } }),
  }).then((r) => r.json());

  const thirdEdit = structuredClone(savedTwo.content);
  thirdEdit.products[0].name = "";
  await fetch(`${studio.origin}/api/draft`, {
    method: "POST",
    headers,
    body: JSON.stringify({ revision: savedTwo.revision, content: thirdEdit, decisions: { company: "draft", [`products/${thirdEdit.products[0].id}`]: "draft" } }),
  });

  const checkpoints = await fetch(`${studio.origin}/api/drafts/checkpoints`, { headers: { Cookie: cookie } }).then((r) => r.json());
  assert.ok(Array.isArray(checkpoints) && checkpoints.length >= 2);
  assert.ok(checkpoints[0].revision > checkpoints[1].revision);
  assert.ok(!JSON.stringify(checkpoints).includes(root) && !JSON.stringify(checkpoints).includes(state));

  const validation = await fetch(`${studio.origin}/api/draft/validation`, { headers: { Cookie: cookie } }).then((r) => r.json());
  assert.equal(validation.draftValid, false);
  assert.ok(Array.isArray(validation.draftErrors) && validation.draftErrors.length > 0);
  assert.equal(validation.approvedValid, true);
});
