import path from "node:path";
import { AtlasError, contentPath, digest, json, readJson, saveJson, time } from "./core.mjs";

export const collections = ["products", "services", "bulletins", "resources"];
const dispositions = new Set(["draft", "ready", "withdraw", "archived"]);
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

export function validateWorkspace(value, baseline) {
  if (!record(value) || value.version !== 1 || !record(value.content) || !record(value.decisions) ||
      !record(value.base) || !Number.isSafeInteger(value.revision) || value.revision < 0 ||
      digest(json(value.base)) !== value.baseDigest ||
      !same(Object.keys(value.content).sort(), Object.keys(baseline).sort()) ||
      !same(Object.keys(value.base).sort(), Object.keys(baseline).sort()) ||
      value.base.schemaVersion !== baseline.schemaVersion || value.content.schemaVersion !== baseline.schemaVersion) {
    throw new AtlasError("Invalid draft workspace or schema version.");
  }
  const keys = new Set(Object.keys(baseline).filter((key) => !collections.includes(key) && key !== "schemaVersion"));
  for (const key of collections) {
    const rows = value.content[key];
    const old = value.base[key];
    if (!Array.isArray(rows) || !Array.isArray(old) || rows.length > 1000) throw new AtlasError(`Invalid ${key} list.`);
    const ids = new Set();
    for (const row of rows) {
      if (!record(row) || typeof row.id !== "string" || row.id.length > 96 || !idPattern.test(row.id) || ids.has(row.id)) {
        throw new AtlasError(`Each ${key} record needs a unique stable ID.`);
      }
      ids.add(row.id);
      keys.add(`${key}/${row.id}`);
    }
    for (const row of old) {
      if (!record(row) || typeof row.id !== "string" || !idPattern.test(row.id)) throw new AtlasError(`Invalid ${key} draft base.`);
      keys.add(`${key}/${row.id}`);
    }
  }
  for (const [key, valueStatus] of Object.entries(value.decisions)) {
    if (!keys.has(key) || !dispositions.has(valueStatus) ||
        (!key.includes("/") && (valueStatus === "withdraw" || valueStatus === "archived"))) {
      throw new AtlasError(`Invalid publication choice for ${key}.`);
    }
  }
  if (Buffer.byteLength(json(value)) > 4_000_000) throw new AtlasError("Draft workspace exceeds the 4 MB content limit.", 413);
  return value;
}

export function projection(workspace, preview = false) {
  const { base, content, decisions } = workspace;
  const result = { ...base };
  for (const [key, value] of Object.entries(content)) {
    if (key === "schemaVersion") continue;
    if (!collections.includes(key)) {
      if (preview || decisions[key] === "ready") result[key] = value;
      continue;
    }
    const changes = new Map(value.map((row) => [row.id, row]));
    const original = new Map(base[key].map((row) => [row.id, row]));
    const projected = [];
    for (const id of new Set([...original.keys(), ...changes.keys()])) {
      const choice = decisions[`${key}/${id}`];
      const previous = original.get(id);
      const edited = changes.get(id);
      if (choice === "withdraw" || choice === "archived") continue;
      const item = preview || choice === "ready" ? edited ?? previous : previous;
      if (item) projected.push(item);
    }
    result[key] = projected.sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
  }
  return result;
}

export function summarizeChanges(base, candidate) {
  const changes = [];
  for (const [key, section] of Object.entries(candidate)) {
    if (!collections.includes(key)) {
      if (!same(base[key], section)) changes.push({ section: key, action: "updated" });
      continue;
    }
    const original = new Map(base[key].map((item) => [item.id, item]));
    for (const item of section) {
      const old = original.get(item.id);
      if (!same(old, item)) changes.push({ section: key, id: item.id, slug: item.slug, previousSlug: old?.slug, action: old ? "updated" : "added" });
      original.delete(item.id);
    }
    for (const old of original.values()) changes.push({ section: key, id: old.id, previousSlug: old.slug, action: "withdrawn" });
  }
  return changes;
}

export function createDraftStore({ root, state }) {
  const file = path.join(state, "draft.json");
  const checkpoints = path.join(state, "draft-checkpoints");
  let pending = Promise.resolve();
  function exclusive(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }
  const approved = () => readJson(path.join(root, contentPath));

  async function get() {
    const base = await approved();
    const current = await readJson(file, null);
    if (current) return validateWorkspace(current, base);
    return { version: 1, revision: 0, baseDigest: digest(json(base)), base, content: structuredClone(base), decisions: {}, savedAt: null };
  }

  async function checkpoint(previous) {
    await saveJson(path.join(checkpoints, `autosave-${previous.revision % 12}.json`), previous);
  }

  async function save({ revision, content, decisions }) {
    const previous = await get();
    if (revision !== previous.revision) throw new AtlasError("Another tab saved a newer draft. Download your edits before reloading.", 409);
    const next = { ...previous, revision: revision + 1, content, decisions, savedAt: time() };
    validateWorkspace(next, previous.base);
    await checkpoint(previous);
    await saveJson(file, next);
    return next;
  }

  async function reconcile({ revision, content, decisions }) {
    const current = await get();
    if (revision === current.revision) return save({ revision, content, decisions });
    if (!Number.isSafeInteger(revision) || revision < 0 || revision > current.revision) {
      throw new AtlasError("The draft revision is invalid. Download your edits before reloading.", 409);
    }
    const base = await readJson(path.join(checkpoints, `autosave-${revision % 12}.json`), null);
    if (!base || base.revision !== revision || base.baseDigest !== current.baseDigest) {
      throw new AtlasError("The draft history or approved base changed. Download your edits before reloading.", 409);
    }
    validateWorkspace({ ...base, content, decisions }, current.base);
    const merged = structuredClone(current);
    const conflicts = [];
    function choose(key, before, local, latest, apply) {
      if (same(before, local) || same(local, latest)) return;
      if (!same(before, latest)) { conflicts.push(key); return; }
      apply(local);
    }
    for (const key of Object.keys(content)) {
      if (key === "schemaVersion") continue;
      if (!collections.includes(key)) {
        const pair = (workspace) => [workspace.content[key], workspace.decisions[key]];
        choose(key, pair(base), pair({ content, decisions }), pair(current), ([value, choice]) => {
          merged.content[key] = value;
          if (choice === undefined) delete merged.decisions[key]; else merged.decisions[key] = choice;
        });
        continue;
      }
      const maps = [base.content[key], content[key], current.content[key]]
        .map((rows) => new Map(rows.map((row) => [row.id, row])));
      const result = new Map(current.content[key].map((row) => [row.id, row]));
      for (const id of new Set(maps.flatMap((map) => [...map.keys()]))) {
        const decisionKey = key + "/" + id;
        const pair = (map, choices) => [map.get(id), choices[decisionKey]];
        choose(decisionKey, pair(maps[0], base.decisions), pair(maps[1], decisions), pair(maps[2], current.decisions),
          ([value, choice]) => {
            if (value === undefined) result.delete(id); else result.set(id, value);
            if (choice === undefined) delete merged.decisions[decisionKey]; else merged.decisions[decisionKey] = choice;
          });
      }
      merged.content[key] = [...result.values()];
    }
    if (conflicts.length) throw new AtlasError("Both tabs changed " + conflicts.slice(0, 8).join(", ") + ". Download your edits before reloading.", 409);
    return save({ revision: current.revision, content: merged.content, decisions: merged.decisions });
  }

  async function importDraft(remote, revision) {
    const previous = await get();
    if (revision !== previous.revision || remote.baseDigest !== previous.baseDigest) {
      throw new AtlasError("The local draft or its approved base changed. Recover and reconcile the copies before importing.", 409);
    }
    validateWorkspace(remote, previous.base);
    return save({ revision, content: remote.content, decisions: remote.decisions });
  }

  async function markPublished(preparedWorkspace, candidate) {
    const previous = await get();
    if (digest(json(candidate)) === previous.baseDigest) return previous;
    if (previous.baseDigest !== preparedWorkspace.baseDigest) throw new AtlasError("The approved draft base changed.", 409);
    const decisions = { ...previous.decisions };
    for (const [key, choice] of Object.entries(preparedWorkspace.decisions)) {
      const [section, id] = key.split("/");
      const currentValue = id ? previous.content[section].find((item) => item.id === id) : previous.content[section];
      const preparedValue = id ? preparedWorkspace.content[section].find((item) => item.id === id) : preparedWorkspace.content[section];
      const publishedValue = id ? candidate[section]?.find((item) => item.id === id) : candidate[section];
      if (choice === "ready" && decisions[key] === choice && same(currentValue, preparedValue) &&
          same(currentValue, publishedValue)) delete decisions[key];
      if (["withdraw", "archived"].includes(choice) && id && decisions[key] === choice &&
          same(currentValue, preparedValue) && !candidate[section]?.some((item) => item.id === id)) delete decisions[key];
    }
    const next = { ...previous, base: candidate, baseDigest: digest(json(candidate)), decisions,
      content: structuredClone(previous.content), revision: previous.revision + 1, savedAt: time() };
    // Refresh unchanged records after a rollback while retaining private edits.
    for (const key of Object.keys(next.content)) {
      if (key === "schemaVersion") continue;
      if (!collections.includes(key)) {
        if (!previous.decisions[key] && same(previous.content[key], previous.base[key])) next.content[key] = structuredClone(candidate[key]);
        continue;
      }
      const old = new Map(previous.base[key].map((item) => [item.id, item]));
      const current = new Map(previous.content[key].map((item) => [item.id, item]));
      const published = new Map(candidate[key].map((item) => [item.id, item]));
      for (const id of new Set([...old.keys(), ...current.keys(), ...published.keys()])) {
        if (previous.decisions[key + "/" + id] || !same(current.get(id), old.get(id))) continue;
        if (published.has(id)) current.set(id, structuredClone(published.get(id))); else current.delete(id);
      }
      next.content[key] = [...current.values()];
    }
    validateWorkspace(next, candidate);
    await checkpoint(previous);
    await saveJson(file, next);
    return next;
  }

  async function restoreCheckpoint(slot, revision, confirmation) {
    if (!Number.isInteger(slot) || slot < 0 || slot > 11 || confirmation !== "RESTORE DRAFT") {
      throw new AtlasError("Enter RESTORE DRAFT to restore the selected autosave.");
    }
    const checkpoint = await readJson(path.join(checkpoints, `autosave-${slot}.json`), null);
    if (!checkpoint) throw new AtlasError("That autosave slot is empty.", 404);
    return importDraft(checkpoint, revision);
  }

  async function listCheckpoints() {
    const entries = [];
    for (let slot = 0; slot < 12; slot++) {
      const cp = await readJson(path.join(checkpoints, `autosave-${slot}.json`), null).catch(() => null);
      if (!cp || !Number.isSafeInteger(cp.revision)) continue;
      const modifiedCount = Object.values(cp.decisions ?? {}).filter((status) => status !== "published").length;
      entries.push({
        slot,
        revision: cp.revision,
        savedAt: cp.savedAt || null,
        decisionCount: Object.keys(cp.decisions ?? {}).length,
        modifiedCount,
      });
    }
    entries.sort((a, b) => b.revision - a.revision);
    return entries;
  }

  return {
    approved, get, listCheckpoints,
    save: (input) => exclusive(() => save(input)),
    reconcile: (input) => exclusive(() => reconcile(input)),
    importDraft: (...args) => exclusive(() => importDraft(...args)),
    markPublished: (...args) => exclusive(() => markPublished(...args)),
    restoreCheckpoint: (...args) => exclusive(() => restoreCheckpoint(...args)),
  };
}
