import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { contentPath, git, saveJson } from "../studio/core.mjs";
import { createDraftStore, projection } from "../studio/drafts.mjs";
import { createPublishing } from "../studio/publishing.mjs";

async function fixture(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mln-concurrent-"));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const root = path.join(dir, "source");
  const state = path.join(dir, "private");
  const base = { schemaVersion: 1, company: { name: "Approved" },
    products: [{ id: "one", name: "One" }, { id: "two", name: "Two" }],
    services: [], bulletins: [], resources: [] };
  await saveJson(path.join(root, contentPath), base);
  return { dir, root, state, base, store: createDraftStore({ root, state }) };
}

function edit(workspace, id, name) {
  const content = structuredClone(workspace.content);
  const decisions = { ...workspace.decisions, ["products/" + id]: "draft" };
  content.products.find((row) => row.id === id).name = name;
  return { revision: workspace.revision, content, decisions };
}

test("simultaneous saves accept one revision and retain the approved base", async (t) => {
  const { store, root, base } = await fixture(t);
  const initial = await store.get();
  const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) =>
    store.save(edit(initial, "one", "Edit " + i))));
  assert.equal(results.filter((item) => item.status === "fulfilled").length, 1);
  for (const item of results.filter((item) => item.status === "rejected")) assert.equal(item.reason.status, 409);
  assert.equal((await store.get()).revision, 1);
  assert.deepEqual(JSON.parse(await readFile(path.join(root, contentPath), "utf8")), base);
});

test("different records reconcile while same-record edits remain recoverable", async (t) => {
  const { store } = await fixture(t);
  const initial = await store.get();
  const first = edit(initial, "one", "First");
  const second = edit(initial, "two", "Second");
  await store.save(first);
  await assert.rejects(() => store.save(second), (error) => error.status === 409);
  const merged = await store.reconcile(second);
  assert.deepEqual(merged.content.products.map((row) => row.name), ["First", "Second"]);
  assert.deepEqual(projection(merged).products.map((row) => row.name), ["One", "Two"]);
  const conflicting = edit(initial, "one", "Other");
  await assert.rejects(() => store.reconcile(conflicting), /Both tabs changed products\/one/);
  assert.equal((await store.get()).revision, 2);
  assert.equal(conflicting.content.products[0].name, "Other");
});

test("restart loads saved private edits and checkpoints without changing approved content", async (t) => {
  const { store, root, state, base } = await fixture(t);
  const initial = await store.get();
  const saved = await store.save(edit(initial, "one", "Private"));
  const restarted = createDraftStore({ root, state });
  assert.deepEqual(await restarted.get(), saved);
  assert.ok((await restarted.listCheckpoints()).some((entry) => entry.revision === 0));
  assert.deepEqual(JSON.parse(await readFile(path.join(root, contentPath), "utf8")), base);
});

test("reconciliation refuses expired history and changed approved bases", async (t) => {
  const { store } = await fixture(t);
  const initial = await store.get();
  const stale = edit(initial, "two", "Unmerged");
  let current = initial;
  for (let i = 0; i < 13; i++) current = await store.save(edit(current, "one", "Version " + i));
  await assert.rejects(() => store.reconcile(stale), /history or approved base changed/);
  const candidate = projection({ ...current, decisions: { "products/one": "ready" } });
  await store.markPublished(current, candidate);
  await assert.rejects(() => store.reconcile(edit(current, "two", "Later")), /history or approved base changed/);
});

test("a changed draft cannot approve an older review", async (t) => {
  const { root, state, store, base } = await fixture(t);
  const initial = await store.get();
  const prepared = await store.save(edit(initial, "one", "Reviewed"));
  const id = "1111111111111111";
  const release = path.join(state, "releases", id);
  await saveJson(path.join(release, "private.json"), { workspace: prepared, candidate: projection(prepared) });
  await saveJson(path.join(release, "review.json"), { id, state: "ready" });
  await store.save(edit(prepared, "two", "Newer private edit"));
  const publishing = createPublishing({ root, state, drafts: store });
  await assert.rejects(() => publishing.approve({ id, confirmation: "PUBLISH " + id }), /draft changed after this review/);
  assert.equal((await publishing.readReview(id)).state, "ready");
  assert.deepEqual(JSON.parse(await readFile(path.join(root, contentPath), "utf8")), base);
});

test("interrupted approval resumes after draft marking without losing private edits", async (t) => {
  const { root, state, store, base } = await fixture(t);
  const initial = await store.get();
  const input = edit(initial, "one", "Approved next");
  input.decisions["products/one"] = "ready";
  const prepared = await store.save(input);
  const candidate = projection(prepared);
  const id = "2222222222222222";
  const release = path.join(state, "releases", id);
  const work = path.join(release, "work");
  await mkdir(work, { recursive: true });
  await git(work, ["init", "--quiet", "--initial-branch=main"]);
  const identity = ["-c", "user.name=Fixture", "-c", "user.email=fixture@localhost", "-c", "commit.gpgsign=false"];
  await saveJson(path.join(work, contentPath), base);
  await git(work, ["add", "--all"]);
  await git(work, [...identity, "commit", "--quiet", "-m", "Base"]);
  const baseRevision = (await git(work, ["rev-parse", "HEAD"])).stdout.trim();
  await saveJson(path.join(work, contentPath), candidate);
  await git(work, ["add", "--all"]);
  const tree = (await git(work, ["write-tree"])).stdout.trim();
  await git(work, [...identity, "commit", "--quiet", "-m", "Reviewed"]);
  await saveJson(path.join(release, "private.json"), { workspace: prepared, candidate });
  await saveJson(path.join(release, "review.json"), { id, state: "publishing", base: baseRevision, tree });
  let interrupted = false;
  const publishing = createPublishing({ root, state, drafts: {
    get: store.get,
    markPublished: async (...args) => {
      const result = await store.markPublished(...args);
      if (!interrupted) { interrupted = true; throw new Error("Simulated interruption"); }
      return result;
    },
  } });
  const approve = () => publishing.approve({ id, confirmation: "PUBLISH " + id });
  await assert.rejects(approve, /Simulated interruption/);
  assert.equal((await publishing.readReview(id)).state, "publishing");
  const recovered = await approve();
  assert.equal(recovered.state, "local");
  assert.equal((await approve()).revision, recovered.revision);
  assert.deepEqual((await store.get()).base, candidate);
  assert.deepEqual(JSON.parse(await readFile(path.join(root, contentPath), "utf8")), base);
});

test("marking an earlier withdrawal preserves a newer decision", async (t) => {
  const { store } = await fixture(t);
  const initial = await store.get();
  const prepared = await store.save({ ...edit(initial, "one", "One"), decisions: { "products/one": "withdraw" } });
  const candidate = projection(prepared);
  const newer = await store.save(edit(prepared, "one", "Keep this edit"));
  await store.markPublished(prepared, candidate);
  assert.equal((await store.get()).decisions["products/one"], newer.decisions["products/one"]);
  assert.equal((await store.get()).content.products[0].name, "Keep this edit");
});

test("restoring an approved revision refreshes unchanged records and preserves pending edits", async (t) => {
  const { store, base } = await fixture(t);
  const initial = await store.get();
  const first = edit(initial, "one", "Published change");
  first.decisions["products/one"] = "ready";
  const prepared = await store.save(first);
  const published = projection(prepared);
  await store.markPublished(prepared, published);
  const current = await store.get();
  const pending = await store.save(edit(current, "two", "Still private"));
  await store.markPublished(pending, base);
  const restored = await store.get();
  assert.equal(restored.content.products[0].name, "One");
  assert.equal(restored.content.products[1].name, "Still private");
  assert.equal(restored.decisions["products/two"], "draft");
  assert.deepEqual(restored.base, base);
  await assert.rejects(() => store.restoreCheckpoint(pending.revision % 12, restored.revision, "RESTORE DRAFT"), /approved base changed/);
});

test("downloaded draft restore checkpoints the current draft and rejects a different base", async (t) => {
  const { store } = await fixture(t);
  const initial = await store.get();
  const first = await store.save(edit(initial, "one", "Downloaded"));
  const second = await store.save(edit(first, "two", "Current"));
  const restored = await store.importDraft(first, second.revision);
  assert.equal(restored.content.products[0].name, "Downloaded");
  assert.equal(restored.content.products[1].name, "Two");
  assert.ok((await store.listCheckpoints()).some((entry) => entry.revision === second.revision));
  await assert.rejects(() => store.importDraft({ ...first, baseDigest: "wrong" }, restored.revision), /approved base changed/);
});
test("preparation rejects an approved file changed outside the selected Git base", async (t) => {
  const { root, state, store, base } = await fixture(t);
  const identity = ["-c", "user.name=Fixture", "-c", "user.email=fixture@localhost", "-c", "commit.gpgsign=false"];
  await git(root, ["init", "--quiet", "--initial-branch=main"]);
  await git(root, ["add", "--all"]);
  await git(root, [...identity, "commit", "--quiet", "-m", "Base"]);
  const initial = await store.get();
  const input = edit(initial, "one", "Ready");
  input.decisions["products/one"] = "ready";
  await store.save(input);
  const changed = structuredClone(base);
  changed.company.name = "Externally changed";
  await saveJson(path.join(root, contentPath), changed);
  const publishing = createPublishing({ root, state, drafts: store, config: { read: async () => ({ releaseRef: "HEAD" }) } });
  await assert.rejects(() => publishing.prepare(), /approved file has uncommitted changes/);
  assert.deepEqual(JSON.parse(await readFile(path.join(root, contentPath), "utf8")), changed);
  assert.equal((await store.get()).content.products[0].name, "Ready");
});
test("approval rejects an approved file changed after review", async (t) => {
  const { root, state, store, base } = await fixture(t);
  const initial = await store.get();
  const input = edit(initial, "one", "Reviewed");
  input.decisions["products/one"] = "ready";
  const workspace = await store.save(input);
  const id = "3333333333333333";
  const release = path.join(state, "releases", id);
  await saveJson(path.join(release, "private.json"), { workspace, candidate: projection(workspace) });
  await saveJson(path.join(release, "review.json"), { id, state: "ready" });
  const changed = structuredClone(base);
  changed.company.name = "External update";
  await saveJson(path.join(root, contentPath), changed);
  const publishing = createPublishing({ root, state, drafts: store });
  await assert.rejects(() => publishing.approve({ id, confirmation: "PUBLISH " + id }), /approved file changed after this review/);
  assert.deepEqual(JSON.parse(await readFile(path.join(root, contentPath), "utf8")), changed);
});