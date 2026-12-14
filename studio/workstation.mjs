import { createServices } from "./server.mjs";
import { cleanLog, git, lockState, saveJson } from "./core.mjs";
import path from "node:path";

try {
  const action = process.argv[2];
  if (Number(process.versions.node.split(".")[0]) < 24) throw new Error("Use Node.js 24 or newer with npm.");
  const { root, state, config, drafts, schedules } = await createServices();
  const releaseLock = await lockState(state);
  try {
    if (action === "setup") {
      const version = (await git(root, ["--version"])).stdout.trim();
      const approval = await config.read();
      await drafts.get();
      await saveJson(path.join(state, "config.json"), approval);
      console.log(`Setup verified on Node ${process.version}, ${version}.\nStudio state: ${state}\nLaunch with npm run studio.`);
    } else if (action === "tick") {
      const result = await schedules.tick();
      console.log(JSON.stringify(result.map(({ id, revision, state }) => ({ id, revision, state }))));
      if (result.some(({ state }) => state === "failed")) process.exitCode = 1;
    } else throw new Error("Use setup or tick.");
  } finally { await releaseLock(); }
} catch (error) {
  console.error(cleanLog(error.message));
  process.exitCode = 1;
}
