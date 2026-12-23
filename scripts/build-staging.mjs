import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { assertNoReviewSamples } from "./check-staging-samples.mjs";
import { assertCommittedInputs } from "./check-staging-inputs.mjs";
import { planPublicFiles } from "./public-files.mjs";
import { assertStaticStagingMedia } from "./check-staging-static-media.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const plan = planPublicFiles(root, { MLN_BUILD_MODE: "preview", MLN_REVIEW_SAMPLES: "0", MLN_ATLAS_PREVIEW: "0" });
assertCommittedInputs(root, ["src/content/approved.json", "hosting/static-media/video-manifest.mjs", "scripts/check-staging-static-media.mjs",
  ...[...plan.publish, ...plan.downloads].map((name) => `public/${name}`)]);

const result = spawnSync(process.execPath, [fileURLToPath(new URL("./build-static.mjs", import.meta.url)), "preview"], {
  env: { ...process.env, MLN_REVIEW_SAMPLES: "0", MLN_ATLAS_PREVIEW: "0" },
  stdio: "inherit", windowsHide: true,
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
const count = assertNoReviewSamples(fileURLToPath(new URL("../out", import.meta.url)));
const output = fileURLToPath(new URL("../out", import.meta.url));
const media = assertStaticStagingMedia(output);
console.log(`Staging export excludes ${count} review bulletins and verifies ${media.videos} static videos with ${media.hlsReferences} HLS assets. No Pages Function or upload was used.`);
