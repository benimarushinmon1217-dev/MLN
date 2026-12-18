import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveSiteBuild, withLocalPreviewSamples } from "../src/lib/site-build.mjs";

try {
  const candidateOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const localOrigin = !candidateOrigin || candidateOrigin === "https://example.invalid" ||
    /^http:\/\/localhost(?::\d{1,5})?$/.test(candidateOrigin);
  const mode = process.argv[2] ??
    (process.env.MLN_ATLAS_PREVIEW === "1" || process.env.MLN_REVIEW_SAMPLES === "1" || localOrigin ? "preview" : "release");
  let env = { ...process.env, MLN_BUILD_MODE: mode, NEXT_TELEMETRY_DISABLED: "1" };
  env = withLocalPreviewSamples(env);
  const { origin } = resolveSiteBuild(env);
  // An explicit value takes precedence over local Next.js dotenv files.
  env.NEXT_PUBLIC_SITE_URL = origin ?? "https://example.invalid";
  if (mode === "preview") console.log("Building a preview export with indexing disabled.");
  for (const [file, ...args] of [
    ["./finalize-static-export.mjs", "--source-only"],
    ["../node_modules/next/dist/bin/next", "build"],
    ["./finalize-static-export.mjs"],
    ["./check-static-export.mjs", `--${mode}`],
  ]) {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), ...args], {
      env,
      stdio: "inherit",
      windowsHide: true,
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Static build failed in ${file} (${result.status ?? result.signal}).`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
