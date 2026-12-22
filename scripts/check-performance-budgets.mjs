import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { exportFiles, pagesAssetLimit } from "./public-files.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = join(root, "out");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

export const PERFORMANCE_BUDGETS = Object.freeze({
  allowedRuntimeDependencies: ["hls.js", "next", "react", "react-dom"],
  maxRuntimeDependencyCount: 4,
  maxJsGzipBytes: 450_000,
  maxCssGzipBytes: 45_000,
  maxImagePayloadBytes: 4 * 1024 * 1024,
  maxVideoPayloadBytes: 60_000_000,
  maxSingleAssetBytes: pagesAssetLimit,
  requiredStaticAssets: [
    "404.html",
    "search-index.json",
    "images/office-location-poster-thumb.webp",
    "videos/mln-company-promo.mp4",
    "videos/mln-video-01-web.mp4",
    "videos/mln-video-02-web.mp4",
    "videos/hls/mln-company-promo/index.m3u8",
    "videos/hls/mln-video-01-web/index.m3u8",
    "videos/hls/mln-video-02-web/index.m3u8",
  ],
});

const runtimeDeps = Object.keys(pkg.dependencies ?? {}).sort();
assert.deepEqual(
  runtimeDeps,
  [...PERFORMANCE_BUDGETS.allowedRuntimeDependencies].sort(),
  `Unexpected runtime dependencies: ${runtimeDeps.join(", ")}`,
);
assert.ok(runtimeDeps.length <= PERFORMANCE_BUDGETS.maxRuntimeDependencyCount);

const files = exportFiles(out);
for (const asset of PERFORMANCE_BUDGETS.requiredStaticAssets) {
  assert.ok(files.has(asset), `Missing required static asset in export: ${asset}`);
}

let jsGzipBytes = 0;
let cssGzipBytes = 0;
let imageBytes = 0;
let videoBytes = 0;

for (const [name, length] of files) {
  assert.ok(length <= PERFORMANCE_BUDGETS.maxSingleAssetBytes, `Asset exceeds 25 MiB limit: ${name} (${length} bytes)`);
  if (name.endsWith(".js")) jsGzipBytes += gzipSync(readFileSync(join(out, name))).length;
  else if (name.endsWith(".css")) cssGzipBytes += gzipSync(readFileSync(join(out, name))).length;
  else if (name.startsWith("images/") || name.startsWith("social/")) imageBytes += length;
  else if (name.startsWith("videos/")) videoBytes += length;
}

assert.ok(
  jsGzipBytes <= PERFORMANCE_BUDGETS.maxJsGzipBytes,
  `Gzipped JS budget exceeded: ${jsGzipBytes} > ${PERFORMANCE_BUDGETS.maxJsGzipBytes} bytes`,
);
assert.ok(
  cssGzipBytes <= PERFORMANCE_BUDGETS.maxCssGzipBytes,
  `Gzipped CSS budget exceeded: ${cssGzipBytes} > ${PERFORMANCE_BUDGETS.maxCssGzipBytes} bytes`,
);
assert.ok(
  imageBytes <= PERFORMANCE_BUDGETS.maxImagePayloadBytes,
  `Exported image payload exceeded: ${imageBytes} > ${PERFORMANCE_BUDGETS.maxImagePayloadBytes} bytes`,
);
assert.ok(
  videoBytes <= PERFORMANCE_BUDGETS.maxVideoPayloadBytes,
  `Exported video payload exceeded: ${videoBytes} > ${PERFORMANCE_BUDGETS.maxVideoPayloadBytes} bytes`,
);

console.log(
  `Performance budgets verified: runtimeDeps=${runtimeDeps.length}, jsGzip=${jsGzipBytes}/${PERFORMANCE_BUDGETS.maxJsGzipBytes}, cssGzip=${cssGzipBytes}/${PERFORMANCE_BUDGETS.maxCssGzipBytes}, images=${imageBytes}/${PERFORMANCE_BUDGETS.maxImagePayloadBytes}, videos=${videoBytes}/${PERFORMANCE_BUDGETS.maxVideoPayloadBytes}.`,
);
