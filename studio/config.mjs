import path from "node:path";
import { AtlasError, readJson, saveJson, secureHttps, within } from "./core.mjs";

const branchPattern = /^[a-zA-Z0-9][a-zA-Z0-9-]*(?:\/[a-zA-Z0-9][a-zA-Z0-9-]*)*$/;
const modes = new Set(["disabled", "simulated", "git"]);

export const defaults = Object.freeze({ siteOrigin: "https://example.invalid", releaseRef: "HEAD", deploymentMode: "disabled",
  productionBranch: "main", simulationRemote: "", draftRemote: "", backupDestination: "", cloudflareAccount: "",
  cloudflareProject: "", analyticsUrl: "", searchConsoleUrl: "" });

function checkedDirectory(value, root, state) {
  if (!value) return "";
  if (!path.isAbsolute(value) || value.startsWith("-") || /[\x00-\x1f]/.test(value)) throw new AtlasError("Enter an absolute local directory.");
  const resolved = path.resolve(value);
  if (within(root, resolved) && !within(state, resolved)) throw new AtlasError("Choose a destination outside the public source tree.");
  return resolved;
}

export function validateConfig(input, root, state) {
  const next = { ...defaults };
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new AtlasError("Invalid configuration.");
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(defaults, key) || typeof input[key] !== "string" || input[key].length > 1024) throw new AtlasError("Invalid configuration field.");
    next[key] = input[key].trim();
  }
  next.siteOrigin = secureHttps(next.siteOrigin, { originOnly: true }).origin;
  if (!branchPattern.test(next.productionBranch) || !branchPattern.test(next.releaseRef) || !modes.has(next.deploymentMode)) {
    throw new AtlasError("Invalid release reference, production branch, or deployment mode.");
  }
  for (const key of ["draftRemote", "simulationRemote", "backupDestination"]) next[key] = checkedDirectory(next[key], root, state);
  if (next.draftRemote && next.draftRemote === next.simulationRemote) throw new AtlasError("Draft and publication remotes need independent repositories.");
  if (next.deploymentMode === "simulated" && !next.simulationRemote) throw new AtlasError("Choose a disposable local bare repository for simulated deployment.");
  if (next.deploymentMode === "git" && next.siteOrigin.endsWith(".invalid")) throw new AtlasError("Configure the authorized production origin before enabling Git deployment.");
  if ((next.cloudflareAccount && !/^[0-9a-f]{32}$/i.test(next.cloudflareAccount)) ||
      (next.cloudflareProject && !/^[a-z0-9][a-z0-9-]{0,62}$/.test(next.cloudflareProject))) throw new AtlasError("Invalid Cloudflare account or project identifier.");
  for (const key of ["analyticsUrl", "searchConsoleUrl"]) if (next[key]) next[key] = secureHttps(next[key]).href;
  return next;
}

export function createConfig({ root, state }) {
  const file = path.join(state, "config.json");
  return {
    read: async () => validateConfig(await readJson(file, defaults), root, state),
    async write(args) {
      const next = validateConfig(args, root, state);
      const existing = await readJson(file, defaults);
      if (next.deploymentMode === "git" && (existing.deploymentMode !== "git" || existing.siteOrigin !== next.siteOrigin || existing.productionBranch !== next.productionBranch || existing.releaseRef !== next.releaseRef)) {
        throw new AtlasError("Enable live Git deployment through the authorized workstation configuration file.");
      }
      await saveJson(file, next);
      return next;
    },
  };
}
