import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exportFiles } from "./public-files.mjs";
import approved from "../src/content/approved.json" with { type: "json" };

export function assertNoReviewSamples(directory, content = approved) {
  const samples = content.bulletins.filter((entry) => entry.isDemo);
  const markers = samples.flatMap(({ slug, title }) => [slug, title.toLowerCase()]);
  for (const name of exportFiles(directory).keys()) {
    const lower = name.toLowerCase();
    assert.ok(!markers.some((marker) => lower.includes(marker)), `Review sample path in staging export: ${name}`);
    if (!/\.(?:html|txt|xml|json|js|rsc)$/i.test(name)) continue;
    const text = readFileSync(join(directory, name), "utf8").toLowerCase();
    assert.ok(!markers.some((marker) => text.includes(marker)), `Review sample content in staging export: ${name}`);
  }
  return samples.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const count = assertNoReviewSamples(resolve(process.argv[2] ?? "out"));
  console.log(`Staging export excludes ${count} review bulletins.`);
}
