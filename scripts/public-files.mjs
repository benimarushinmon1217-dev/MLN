import assert from "node:assert/strict";
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
import { inspectReferences, isPublicAssetPath, managedAssetPattern, validateContent } from "../src/content/schema.mjs";
import { publishedBulletins, publishedProducts, publishedServices } from "../src/lib/publication-policy.mjs";
import { resolveSiteBuild } from "../src/lib/site-build.mjs";
import approved from "../src/content/approved.json" with { type: "json" };

import videoCollection from "../src/content/video-collection.json" with { type: "json" };

export const pagesFileLimit = 20_000;
export const pagesAssetLimit = 25 * 1024 * 1024;
const fixedUiFiles = [
  "favicon.ico",
  "images/leadership-ceo-message.webp",
  "images/leadership-vice-president-message.webp",
  "images/mln-mark-transparent.webp",
  "images/mln-mark-compact.webp",
  "images/home-audience.webp",
  "images/home-audience-mobile.webp",
  "images/business-audience.webp",
  "images/business-audience-mobile.webp",
  "images/facility-audience.webp",
  "images/facility-audience-mobile.webp",
  "images/office-location.webp",
  "images/office-location-mobile.webp",
  "images/office-location-poster.webp",
  "images/office-location-poster-thumb.webp",
  "images/service-power-guidance.webp",
  "images/service-load-evaluation.webp",
  "images/service-install-support.webp",
  "images/service-customer-education.webp",
  "images/voltshield-front-face-hd.webp",
  "images/voltshield-front-face-mobile.webp",
  "images/voltshield-front-face-mobile.avif",
  "images/voltshield-product-cutout-mobile.avif",
  "images/cardiovolt-product-cutout-mobile.avif",
  "images/home-audience-mobile.avif",
  "images/business-audience-mobile.avif",
  "images/facility-audience-mobile.avif",
  "images/office-location-mobile.avif",
  "images/voltshield-product-cutout-mobile.webp",
  "images/cardiovolt-product-cutout-mobile.webp",
];

// Pending owner-supplied concept packaging files: included in static exports when present,
// without breaking clean committed checkouts when omitted pending owner sign-off.
const optionalOwnerUiFiles = [
  "images/voltshield-carton-reference.png",
  "images/voltshield-package-window-unit.webp",
  "images/voltshield-package-hanger-tab.webp",
];

export function exportFiles(directory) {
  const result = new Map();
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    const file = join(entry.parentPath, entry.name);
    const name = relative(directory, file).replaceAll("\\", "/");
    const stat = lstatSync(file);
    assert.ok(!stat.isSymbolicLink() && realpathSync(file) === file, `Unexpected file link: ${name}`);
    if (stat.isDirectory()) continue;
    assert.ok(stat.isFile(), `Unexpected file type: ${name}`);
    result.set(name, stat.size);
  }
  return result;
}

export function planPublicFiles(root, env = process.env, content = approved) {
  const errors = validateContent(content);
  assert.equal(errors.length, 0, errors.join("\n"));
  const review = resolveSiteBuild(env).samples || env.MLN_ATLAS_PREVIEW === "1";
  const approvedPublic = {
    ...content,
    products: review ? content.products : publishedProducts(content.products),
    services: review ? content.services : publishedServices(content.services),
    bulletins: review ? content.bulletins : publishedBulletins(content.bulletins),
    aboutPage: {
      ...content.aboutPage,
      leadership: review || content.aboutPage.showLeadership ? content.aboutPage.leadership : [],
      certificate: review || content.aboutPage.showCertificate ? content.aboutPage.certificate : undefined,
    },
  };
  const downloads = new Set(content.resources.map((item) => item.file.slice(1)));
  const publish = new Set(fixedUiFiles);
  const publicFiles = exportFiles(join(root, "public"));
  assert.ok(Array.isArray(videoCollection) && videoCollection.length > 0, "Video catalog must contain at least one clip");
  const videoIds = new Set();
  for (const clip of videoCollection) {
    assert.ok(clip.id && !videoIds.has(clip.id), "Video ids must be nonempty and unique");
    videoIds.add(clip.id);
    assert.ok(clip.title && ["portrait", "landscape"].includes(clip.orientation), "Invalid video metadata: " + clip.id);
    assert.ok(isPublicAssetPath(clip.src) && clip.src.startsWith("/videos/") && clip.src.endsWith(".mp4"), "Invalid video path: " + clip.src);
    publish.add(clip.src.slice(1));
    const videoFile = /^\/videos\/([^/]+)\.mp4$/u.exec(clip.src);
    assert.ok(videoFile, "HLS video source must use a flat MP4 path: " + clip.src);
    const hlsPrefix = `videos/hls/${videoFile[1]}/`;
    const hlsFiles = [...publicFiles.keys()].filter((file) => file.startsWith(hlsPrefix));
    assert.ok(hlsFiles.includes(hlsPrefix + "index.m3u8"), "Missing HLS playlist: " + hlsPrefix);
    assert.ok(hlsFiles.includes(hlsPrefix + "init.mp4"), "Missing HLS init segment: " + hlsPrefix);
    assert.ok(hlsFiles.some((file) => /^segment_\d+\.m4s$/u.test(file.slice(hlsPrefix.length))), "Missing HLS media segments: " + hlsPrefix);
    for (const file of hlsFiles) publish.add(file);
    if (clip.poster) {
      assert.ok(isPublicAssetPath(clip.poster), "Invalid video poster: " + clip.poster);
      publish.add(clip.poster.slice(1));
    }
  }
  for (const { kind, target } of inspectReferences(approvedPublic)) {
    if (kind !== "asset") continue;
    assert.ok(isPublicAssetPath(target), `Invalid approved local asset path: ${target}`);
    publish.add(target.slice(1));
  }

  const originals = ["videos/mln-video-01.mp4", "videos/mln-video-02.mp4"];
  assert.ok(originals.every((name) => !publish.has(name)),
    "Use the web derivatives for the oversized promotional videos.");
  for (const optionalFile of optionalOwnerUiFiles) {
    if (publicFiles.has(optionalFile)) publish.add(optionalFile);
  }
  for (const file of publish) {
    const size = publicFiles.get(file);
    assert.ok(size && size <= pagesAssetLimit, `Missing, empty, mis-cased or oversized approved asset: ${file}`);
    if (/^media\/[a-f0-9]{64}\.webp$/.test(file)) {
      for (const suffix of ["-sm.webp", "-thumb.webp"]) {
        const derivative = file.replace(/\.webp$/, suffix);
        const derivativeSize = publicFiles.get(derivative);
        assert.ok(derivativeSize && derivativeSize <= pagesAssetLimit, `Invalid managed derivative: ${derivative}`);
        publish.add(derivative);
      }
    }
  }
  for (const file of publicFiles.keys()) {
    if (!file.startsWith("media/")) continue;
    assert.ok(managedAssetPattern.test("/" + file), `Invalid managed media filename: ${file}`);
  }
  const exclude = [...publicFiles.keys()].filter((file) => !publish.has(file));
  return { publish, exclude, downloads };
}
