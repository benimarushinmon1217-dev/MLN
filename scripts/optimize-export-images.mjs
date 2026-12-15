import { lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import sharp from "sharp";

const IMAGE_EXTENSIONS = new Set([".png", ".webp", ".jpg", ".jpeg"]);

function collectExportImages(outputDir) {
  const targets = [];
  for (const folder of ["images", "social"]) {
    const base = join(outputDir, folder);
    let entries;
    try {
      entries = readdirSync(base, { recursive: true, withFileTypes: true });
    } catch (error) {
      if (error && error.code === "ENOENT") continue;
      throw error;
    }
    for (const entry of entries) {
      const fullPath = join(entry.parentPath, entry.name);
      const stat = lstatSync(fullPath);
      if (stat.isSymbolicLink() || !stat.isFile()) continue;
      const ext = extname(entry.name).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) continue;
      targets.push({
        fullPath,
        relPath: relative(outputDir, fullPath).replaceAll("\\", "/"),
        ext,
      });
    }
  }
  return targets.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

export async function optimizeImageBuffer(buffer, ext, sharpImpl = sharp) {
  const normalizedExt = ext.toLowerCase();
  if (normalizedExt === ".png") {
    return sharpImpl(buffer)
      .png({ compressionLevel: 9, palette: true, quality: 88, effort: 10 })
      .toBuffer();
  }
  if (normalizedExt === ".webp") {
    return sharpImpl(buffer)
      .webp({ quality: 82, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  if (normalizedExt === ".jpg" || normalizedExt === ".jpeg") {
    return sharpImpl(buffer)
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  }
  return buffer;
}

export async function optimizeExportImages(outputDir, { sharpImpl = sharp } = {}) {
  const targets = collectExportImages(outputDir);
  let filesOptimized = 0;
  let originalBytes = 0;
  let optimizedBytes = 0;

  for (const target of targets) {
    const original = readFileSync(target.fullPath);
    originalBytes += original.length;
    const candidate = await optimizeImageBuffer(original, target.ext, sharpImpl);
    if (candidate.length > 0 && candidate.length < original.length) {
      writeFileSync(target.fullPath, candidate);
      optimizedBytes += candidate.length;
      filesOptimized += 1;
    } else {
      optimizedBytes += original.length;
    }
  }

  return {
    filesScanned: targets.length,
    filesOptimized,
    originalBytes,
    optimizedBytes,
    savedBytes: originalBytes - optimizedBytes,
  };
}
