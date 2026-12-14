import path from "node:path";
import { AtlasError, cleanLog, readJson, saveJson, time, token } from "./core.mjs";

const zonedTime = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-](\d{2}):(\d{2}))$/;

function scheduleInstant(value) {
  const match = typeof value === "string" ? zonedTime.exec(value) : null;
  if (!match) return NaN;
  const [, day, hour, minute, seconds = "0", zoneHour = "0", zoneMinute = "0"] = match;
  const date = new Date(`${day}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(day) ||
      Number(hour) > 23 || Number(minute) > 59 || Number(seconds) > 59 || Number(zoneHour) > 14 ||
      Number(zoneMinute) > 59 || (zoneHour === "14" && zoneMinute !== "00")) return NaN;
  return Date.parse(value);
}

export function createSchedules({ state, publishing, config, now = Date.now }) {
  const file = path.join(state, "schedules.json");
  const list = () => readJson(file, []);

  async function add({ releaseId, when, confirmation }) {
    const instant = scheduleInstant(when);
    if (!Number.isFinite(instant) || instant <= now()) {
      throw new AtlasError("Choose a future date and time with its timezone offset.");
    }
    const release = await publishing.readReview(releaseId);
    const settings = await config.read();
    if (!release.revision || confirmation !== `SCHEDULE ${releaseId}` || settings.deploymentMode === "disabled" || release.origin !== settings.siteOrigin) {
      throw new AtlasError(`Choose an approved revision and configured destination, then enter SCHEDULE ${releaseId}.`);
    }
    const existing = await list();
    if (existing.some((entry) => entry.releaseId === releaseId && ["scheduled", "running", "succeeded"].includes(entry.state))) {
      throw new AtlasError("This exact revision already has a schedule or has run.", 409);
    }
    const record = { id: token().slice(0, 16), releaseId, revision: release.revision, when: new Date(instant).toISOString(),
      state: "scheduled", mode: settings.deploymentMode, branch: settings.productionBranch,
      simulationRemote: settings.simulationRemote, origin: settings.siteOrigin, createdAt: time() };
    await saveJson(file, [record, ...existing].slice(0, 100));
    return record;
  }

  async function cancel({ id, confirmation }) {
    const existing = await list();
    const record = existing.find((entry) => entry.id === id);
    if (!record || record.state !== "scheduled" || confirmation !== `CANCEL ${id}`) throw new AtlasError("Enter the exact cancellation confirmation for a scheduled revision.");
    record.state = "cancelled";
    record.finishedAt = time();
    await saveJson(file, existing);
    return record;
  }

  async function tick(hooks = {}) {
    const existing = await list();
    const finished = [];
    for (const record of existing.filter((entry) => entry.state === "running" || (entry.state === "scheduled" && Date.parse(entry.when) <= now())).reverse()) {
      hooks.signal?.throwIfAborted();
      record.state = "running";
      await saveJson(file, existing);
      try {
        const settings = await config.read();
        const release = await publishing.readReview(record.releaseId);
        if (release.revision !== record.revision || record.mode !== settings.deploymentMode || record.branch !== settings.productionBranch ||
            record.origin !== settings.siteOrigin || record.simulationRemote !== settings.simulationRemote) {
          throw new AtlasError("The approved revision or destination changed after scheduling.", 409);
        }
        const result = await publishing.deploy({ id: record.releaseId, confirmation: `DEPLOY ${record.releaseId}` }, hooks);
        record.state = "succeeded";
        record.outcome = result.state;
      } catch (error) {
        record.state = "failed";
        record.error = cleanLog(error.message);
      }
      record.finishedAt = time();
      await saveJson(file, existing);
      finished.push(record);
    }
    return finished;
  }

  return { list, add, cancel, tick };
}
