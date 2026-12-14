import path from "node:path";
import { AtlasError, cleanLog, readJson, saveJson, time, token } from "./core.mjs";

export function createJobs(state) {
  const file = path.join(state, "outcomes.json");
  let active;
  let storage = Promise.resolve();

  function withStorage(operation) {
    const previous = storage;
    let release;
    storage = new Promise((resolve) => { release = resolve; });
    return previous.then(operation).finally(release);
  }

  async function list() {
    return withStorage(async () => {
      const data = await readJson(file, []);
      const outcomes = data.filter((item) => item.state !== "running" || item.id !== active?.record.id).map((item) =>
        item.state === "running" ? { ...item, state: "interrupted", error: "Studio stopped during this operation." } : item);
      return { current: active?.record ? structuredClone(active.record) : null, outcomes };
    });
  }

  function start(operation, handler, { cancelable = true } = {}) {
    if (active) throw new AtlasError("Wait for the current Studio operation to finish.", 409);
    const record = { id: token().slice(0, 16), operation, cancelable, state: "running", startedAt: time(), log: "" };
    const controller = new AbortController();
    const started = Date.now();
    const current = { record, controller };
    active = current;
    current.done = (async () => {
      const { outcomes } = await list();
      try {
        await withStorage(() => saveJson(file, [record, ...outcomes].slice(0, 25)));
        record.result = await handler({ signal: controller.signal, onLog: (line) => { record.log = (record.log + cleanLog(line)).slice(-24_000); } });
        record.state = "succeeded";
      } catch (error) {
        record.state = controller.signal.aborted ? "cancelled" : "failed";
        record.error = cleanLog(error.message);
      } finally {
        record.finishedAt = time();
        record.durationMs = Date.now() - started;
        try {
          await withStorage(() => saveJson(file, [record, ...outcomes].slice(0, 25)));
        } finally {
          active = undefined;
        }
      }
      return record;
    })().catch((error) => {
      active = undefined;
      return { ...record, state: "failed", error: cleanLog(error.message) };
    });
    return record;
  }

  function cancel(id) {
    if (!active || active.record.id !== id || !active.record.cancelable) throw new AtlasError("That operation cannot be cancelled now.", 409);
    active.controller.abort();
    return { state: "cancelling" };
  }

  return { list, start, cancel, busy: () => Boolean(active), wait: () => active?.done };
}
