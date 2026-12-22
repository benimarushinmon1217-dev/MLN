import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { videoManifest } from "../hosting/pages-range/video-manifest.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const loadedFiles = [import.meta.url, new URL("../hosting/pages-range/video-manifest.mjs", import.meta.url)]
  .map((file) => [file, hash(readFileSync(new URL(file)))]);

function assertLoadedInputs() {
  for (const [file, expected] of loadedFiles) {
    assert.equal(hash(readFileSync(new URL(file))), expected, "Restart Studio after changing the Range package source.");
  }
}

function rangeFiles() {
  const read = (name) => readFileSync(new URL("../hosting/pages-range/" + name, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const range = read("range.mjs");
  const importLine = 'import { videoManifest } from "./video-manifest.mjs";';
  assert.equal(range.split(importLine).length, 2);
  const adapter = "\nexport default { fetch(request, env, context) { return handleVideoRange(request, env.ASSETS, promise => context.waitUntil(promise), undefined, env.VIDEO_R2); } };\n";
  return {
    "_worker.js": read("video-manifest.mjs") + "\n" + range.replace(importLine, "") + adapter,
    "_routes.json": JSON.stringify({ version: 1, include: Object.keys(videoManifest), exclude: ["/videos/hls/*"] }, null, 2) + "\n",
  };
}

function verifyVideos(output) {
  assertLoadedInputs();
  for (const [url, entry] of Object.entries(videoManifest)) {
    const file = path.join(output, url.slice(1));
    const info = lstatSync(file);
    assert.ok(info.isFile() && !info.isSymbolicLink());
    const bytes = readFileSync(file);
    assert.equal(bytes.length, entry.bytes, "Export size mismatch: " + url);
    assert.equal(hash(bytes), entry.sha256, "Export hash mismatch: " + url);
  }
}

export function writePagesRangePackage(output) {
  verifyVideos(output);
  for (const [name, content] of Object.entries(rangeFiles())) {
    writeFileSync(path.join(output, name), content, { flag: "wx" });
  }
}

export function assertPagesRangePackage(output) {
  verifyVideos(output);
  for (const [name, content] of Object.entries(rangeFiles())) {
    const file = path.join(output, name);
    const info = lstatSync(file);
    assert.ok(info.isFile() && !info.isSymbolicLink());
    assert.equal(readFileSync(file, "utf8"), content, "Range package mismatch: " + name);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.ok(process.argv[2], "Provide the verified static export directory.");
  writePagesRangePackage(path.resolve(process.argv[2]));
}
