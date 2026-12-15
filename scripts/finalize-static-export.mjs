import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, renameSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveSiteBuild } from "../src/lib/site-build.mjs";
import { exportFiles, pagesAssetLimit, pagesFileLimit, planPublicFiles } from "./public-files.mjs";
import { optimizeExportImages } from "./optimize-export-images.mjs";
import { pagesHeaders, protectDocument } from "./security-headers.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "out");
const plan = planPublicFiles(root);

if (process.argv[2] === "--source-only") {
  console.log(`Approved public media inventory checked (${plan.publish.size} files).`);
} else {
  for (const name of plan.exclude) rmSync(join(output, name), { force: true });
  assert.ok(!existsSync(join(output, "_headers")), "Keep hosting policy in scripts/security-headers.mjs.");
  for (const name of exportFiles(output).keys()) {
    const file = join(output, name);
    if (/^(?:404|_not-found)\/|^(?:products|bulletin|resources)\/_unpublished\//.test(name)) {
      rmSync(file);
    } else if (name.endsWith(".html")) {
      writeFileSync(file, protectDocument(readFileSync(file, "utf8")));
    } else {
      // The static router requests dot-separated segment names. Next's Windows
      // export can leave native path separators inside those names.
      const segment = /^((?:[a-z0-9-]+\/)*)(__next\.[^/]+\/.+\.txt)$/.exec(name);
      if (!segment) continue;
      const filename = segment[1] + segment[2].replaceAll("/", ".");
      assert.ok(!existsSync(join(output, filename)), `Conflicting static segment payload: ${filename}`);
      renameSync(file, join(output, filename));
    }
  }
  for (const marker of ["404", "_not-found", "products/_unpublished", "bulletin/_unpublished", "resources/_unpublished"]) {
    const directory = join(output, marker);
    if (!existsSync(directory)) continue;
    const entries = readdirSync(directory, { recursive: true, withFileTypes: true });
    assert.ok(entries.every((entry) => entry.isDirectory()), `Unexpected files in reserved export marker: ${marker}`);
    const branches = entries.map((entry) => join(entry.parentPath, entry.name)).sort((a, b) => b.length - a.length);
    for (const branch of branches) rmdirSync(branch);
    rmdirSync(directory);
  }
  writeFileSync(join(output, "_headers"), pagesHeaders({
    preview: resolveSiteBuild().mode === "preview",
    downloads: plan.downloads,
  }), { flag: "wx" });

  const imageOpt = await optimizeExportImages(output);
  if (imageOpt.filesOptimized > 0) {
    console.log(
      `Optimized ${imageOpt.filesOptimized}/${imageOpt.filesScanned} exported images (${imageOpt.originalBytes} -> ${imageOpt.optimizedBytes} bytes, saved ${imageOpt.savedBytes} bytes).`,
    );
  }

  const files = exportFiles(output);
  assert.ok(files.size <= pagesFileLimit, "Static export exceeds the Pages Free file count.");
  let bytes = 0;
  let largest = { name: "", size: 0 };
  for (const [name, size] of files) {
    assert.ok(size <= pagesAssetLimit, `Pages asset exceeds 25 MiB: ${name}`);
    bytes += size;
    if (size > largest.size) largest = { name, size };
  }
  console.log(`Export finalized: ${files.size} files, ${bytes} bytes; largest is ${largest.name} (${largest.size} bytes).`);
}
