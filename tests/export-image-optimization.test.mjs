import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { optimizeExportImages } from "../scripts/optimize-export-images.mjs";

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

test("optimizeExportImages deterministically compresses PNG/WebP while preserving dimensions and transparency", async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mln-img-opt-"));
  try {
    const sourceDir = path.join(tmp, "public", "images");
    const outDirA = path.join(tmp, "outA");
    const outDirB = path.join(tmp, "outB");
    mkdirSync(sourceDir, { recursive: true });
    mkdirSync(path.join(outDirA, "images"), { recursive: true });
    mkdirSync(path.join(outDirB, "images"), { recursive: true });

    // Create a noisy RGBA PNG (uncompressed/high-entropy) that shrinks significantly under palette PNG optimization.
    const width = 240;
    const height = 160;
    const raw = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        raw[idx] = (x * 7 + y * 3) % 256;
        raw[idx + 1] = (x * 5 + y * 11) % 256;
        raw[idx + 2] = (x * 13 + y * 2) % 256;
        raw[idx + 3] = x < 40 ? 0 : 255; // transparent margin preserved
      }
    }
    const sourcePng = await sharp(raw, { raw: { width, height, channels: 4 } })
      .png({ compressionLevel: 0 })
      .toBuffer();

    const sourcePath = path.join(sourceDir, "sample.png");
    writeFileSync(sourcePath, sourcePng);
    const sourceHashBefore = sha256(readFileSync(sourcePath));

    writeFileSync(path.join(outDirA, "images", "sample.png"), sourcePng);
    writeFileSync(path.join(outDirB, "images", "sample.png"), sourcePng);

    const resA = await optimizeExportImages(outDirA);
    const resB = await optimizeExportImages(outDirB);

    assert.equal(resA.filesScanned, 1);
    assert.equal(resA.filesOptimized, 1);
    assert.ok(resA.optimizedBytes < resA.originalBytes);
    assert.equal(resA.optimizedBytes, resB.optimizedBytes);

    const optBufA = readFileSync(path.join(outDirA, "images", "sample.png"));
    const optBufB = readFileSync(path.join(outDirB, "images", "sample.png"));
    assert.equal(sha256(optBufA), sha256(optBufB));

    const meta = await sharp(optBufA).metadata();
    assert.equal(meta.width, width);
    assert.equal(meta.height, height);
    assert.equal(meta.hasAlpha, true);

    // Source artwork remains byte-for-byte untouched.
    assert.equal(sha256(readFileSync(sourcePath)), sourceHashBefore);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
