import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import videos from "../src/content/video-collection.json" with { type: "json" };

const root = path.resolve(import.meta.dirname, "..");
const check = process.argv[2] === "--check";
const assets = path.resolve(root, check && process.argv[3] ? process.argv[3] : "public");
const entries = Object.fromEntries(videos.map(({ src }) => {
  assert.match(src, /^\/videos\/[a-z0-9][a-z0-9.-]*\.mp4$/);
  const bytes = readFileSync(path.join(assets, src.slice(1)));
  assert.ok(bytes.length > 0 && bytes.length <= 25 * 1024 * 1024);
  return [src, { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") }];
}));
assert.equal(Object.keys(entries).length, videos.length);
const output = `export const videoManifest = ${JSON.stringify(entries, null, 2)};\n`;
const destination = path.join(root, "hosting/static-media/video-manifest.mjs");
if (check) assert.equal(readFileSync(destination, "utf8").replaceAll("\r\n", "\n"), output, "Video manifest is stale.");
else writeFileSync(destination, output);
