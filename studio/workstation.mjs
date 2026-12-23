import { createServices } from "./server.mjs";
import { cleanLog, command, git, lockState, saveJson } from "./core.mjs";
import { inspectWorkspaceFreshness } from "./freshness.mjs";
import path from "node:path";

try {
  const action = process.argv[2];
  if (Number(process.versions.node.split(".")[0]) < 24) throw new Error("Use Node.js 24 or newer with npm.");
  const { root, state, config, drafts, schedules, productionBridge } = await createServices();
  let studioLockHeld = false;
  let releaseLock = async () => {};
  try {
    releaseLock = await lockState(state);
  } catch (error) {
    if (action !== "doctor" || error?.status !== 409) throw error;
    studioLockHeld = true;
  }
  try {
    if (action === "setup") {
      const version = (await git(root, ["--version"]).catch((error) => {
        if (error.code === "ENOENT") throw new Error("Git is required for setup. Install Git and ensure it is on PATH.");
        throw error;
      })).stdout.trim();
      const approval = await config.read();
      await drafts.get();
      await saveJson(path.join(state, "config.json"), approval);
      console.log(`Setup verified on Node ${process.version}, ${version}.\nStudio state: ${state}\nLaunch with npm run studio.`);
    } else if (action === "doctor") {
      const gitVersion = await git(root, ["--version"]).then((r) => r.stdout.trim()).catch(() => null);
      const ffmpegBin = process.env.ATLAS_FFMPEG || process.env.ATLAS_TEST_FFMPEG || "ffmpeg";
      const ffmpegOk = await command(ffmpegBin, ["-version"], { cwd: root, timeout: 10_000 }).then(() => true).catch(() => false);
      let bridge = null;
      let ledgerError = null;
      try {
        bridge = await productionBridge.getStatus();
      } catch (error) {
        ledgerError = cleanLog(error.message);
      }
      const freshness = await inspectWorkspaceFreshness({ root, state, productionBridge, allowFetch: false });
      const summary = {
        node: process.version,
        platform: process.platform,
        gitAvailable: Boolean(gitVersion),
        gitVersion,
        ffmpegConfigured: ffmpegOk,
        stateDirectoryInitialized: true,
        studioLockHeld,
        ledgerHealthy: ledgerError === null,
        ledgerError,
        holdingMode: bridge ? bridge.holdingMode : true,
        productionEnabled: bridge ? bridge.productionEnabled : false,
        approvedValid: bridge ? bridge.currentApprovedValid : false,
        attestationKeyInitialized: Boolean(bridge?.attestationKey?.initialized),
        missingCloudflarePrerequisites: bridge ? bridge.cloudflare.missingPrerequisites : [],
        freshness,
      };
      console.log(JSON.stringify(summary, null, 2));
    } else if (action === "freshness") {
      const allowFetch = process.argv.includes("--fetch");
      const freshness = await inspectWorkspaceFreshness({ root, state, productionBridge, allowFetch });
      console.log(JSON.stringify(freshness, null, 2));
    } else if (action === "tick") {
      const result = await schedules.tick();
      console.log(JSON.stringify(result.map(({ id, revision, state }) => ({ id, revision, state }))));
      if (result.some(({ state }) => state === "failed")) process.exitCode = 1;
    } else throw new Error("Use setup, doctor, or tick.");
  } finally { await releaseLock(); }
} catch (error) {
  console.error(cleanLog(error.message));
  process.exitCode = 1;
}
