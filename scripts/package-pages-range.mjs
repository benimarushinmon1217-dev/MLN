import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { videoManifest } from "../hosting/pages-range/video-manifest.mjs";

assert.ok(process.argv[2], "Provide the verified static export directory.");
const output = path.resolve(process.argv[2]);
for (const [url, entry] of Object.entries(videoManifest)) {
  const file = path.join(output, url.slice(1));
  assert.ok(lstatSync(file).isFile() && !lstatSync(file).isSymbolicLink());
  const bytes = readFileSync(file);
  assert.equal(bytes.length, entry.bytes, `Export size mismatch: ${url}`);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), entry.sha256, `Export hash mismatch: ${url}`);
}
const read = (name) => readFileSync(new URL(`../hosting/pages-range/${name}`, import.meta.url), "utf8");
const range = read("range.mjs");
const importLine = 'import { videoManifest } from "./video-manifest.mjs";';
assert.equal(range.split(importLine).length, 2);
const adapter = "\nexport default { fetch(request, env, context) { return handleVideoRange(request, env.ASSETS, promise => context.waitUntil(promise)); } };\n";
writeFileSync(path.join(output, "_worker.js"), read("video-manifest.mjs") + "\n" + range.replace(importLine, "") + adapter, { flag: "wx" });
writeFileSync(path.join(output, "_routes.json"), JSON.stringify({ version: 1, include: Object.keys(videoManifest), exclude: [] }, null, 2) + "\n", { flag: "wx" });
