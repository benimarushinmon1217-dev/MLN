import assert from "node:assert/strict";
import test from "node:test";
import approved from "../src/content/approved.json" with { type: "json" };
import { isAtlasPreview } from "../src/content/preview.mjs";
import { publishedBulletins } from "../src/lib/publication-policy.mjs";
import { resolveSiteBuild, withLocalPreviewSamples } from "../src/lib/site-build.mjs";
import { indexablePaths, inspectReferences, isPublicAssetPath, isSafeContentHref, publicPaths, validateContent } from "../src/content/schema.mjs";

test("the migration preserves the documented variants and excludes local review routes from public indexing", () => {
  assert.deepEqual(validateContent(approved), []);
  const voltShield = approved.products.find(({ id }) => id === "product-voltshield");
  const capacitances = voltShield.variants.map(({ specifications }) => specifications.capacitance);
  assert.deepEqual(capacitances, [30, 60, 120]);
  const variantIds = voltShield.variants.map(({ id }) => id);
  assert.equal(new Set(variantIds).size, 3);
  for (const variant of voltShield.variants) {
    assert.ok(variant.name.endsWith(`${variant.specifications.capacitance} µF`), `Unexpected variant label: ${variant.name}`);
  }
  const originalPath = "/products/electric-current-correctors/";
  const officialBulletinPath = `/bulletin/${approved.bulletins[0].slug}/`;
  const reviewSample = {
    ...approved.bulletins[0],
    id: "local-review-bulletin",
    slug: "local-review-bulletin",
    isDemo: true,
    publication: "published",
  };
  const withReviewSample = { ...approved, bulletins: [...approved.bulletins, reviewSample] };
  const reviewSamplePath = `/bulletin/${reviewSample.slug}/`;
  assert.ok(publicPaths(approved).includes(originalPath));
  assert.ok(publicPaths(approved).includes(officialBulletinPath));
  assert.ok(publicPaths(approved, { samples: true }).includes(officialBulletinPath));
  assert.ok(indexablePaths(approved).includes(officialBulletinPath));
  assert.ok(publicPaths(withReviewSample, { samples: true }).includes(reviewSamplePath));
  assert.ok(!publicPaths(withReviewSample).includes(reviewSamplePath));
  assert.ok(!indexablePaths(withReviewSample).includes(reviewSamplePath));
  assert.ok(!indexablePaths(approved).includes("/products/shortlist/"));
});

test("approved content rejects publication state, unsafe fields, and impossible dates", () => {
  const bad = structuredClone(approved);
  bad.products[0].publication = "draft";
  bad.bulletins[0].publicationDate = "2026-02-30";
  bad.resources.push({ id: "invalid-file", slug: "invalid-file", title: "File", description: "A document", file: "/media/../hidden.pdf", arbitrary: "unsafe" });
  const errors = validateContent(bad);
  for (const expected of ["products[0].publication", "bulletins[0].publicationDate", "resources[0].file", "resources[0].arbitrary"]) {
    assert.ok(errors.some((error) => error.includes(expected)), `${expected} rejection is missing`);
  }
  assert.equal(isSafeContentHref("https://example.test/product"), true);
  assert.equal(isSafeContentHref("/products/#products"), true);
  assert.equal(isSafeContentHref("//example.test/"), false);
  assert.equal(isSafeContentHref("/products/%2e%2e/"), false);
  assert.equal(isSafeContentHref("https://reader:password@example.test/"), false);
});

test("relationship checks block broken links, duplicate routes and hidden anchors", () => {
  const bad = structuredClone(approved);
  bad.products[0].relatedProductIds = ["missing-model"];
  bad.products[1].slug = bad.products[0].slug;
  bad.products[0].cta.href = "/products/no-such-product/";
  bad.homepage.visibility = { products: false };
  const errors = validateContent(bad);
  assert.ok(errors.some((error) => error.includes("unknown product ID missing-model")));
  assert.ok(errors.some((error) => error.includes("Duplicate products slug") && error.includes(bad.products[0].slug)));
  assert.ok(errors.some((error) => error.includes("unavailable content route /products/no-such-product/")));
  assert.ok(errors.some((error) => error.includes("links to a hidden homepage section")));
});

test("resources and associations use stable IDs and an independent public slug", () => {
  const content = structuredClone(approved);
  const file = `/media/${"a".repeat(64)}.pdf`;
  content.resources.push({ id: "resource-flyer", slug: "product-flyer", title: "Product flyer", description: "Sample file reference", file });
  content.products[0].resourceIds = ["resource-flyer"];
  content.bulletins[0].bodyFormat = "markdown";
  content.bulletins[0].body = `Approved copy with a [download](${file}).`;
  assert.equal(isPublicAssetPath(file), true);
  assert.equal(isPublicAssetPath("/media/unverified.pdf"), false);
  assert.deepEqual(validateContent(content), []);
  assert.ok(inspectReferences(content).some((item) => item.kind === "resource" && item.target === "resource-flyer"));
  assert.ok(inspectReferences(content).some((item) => item.kind === "asset" && item.target === file && item.owner.endsWith(".body")));
  assert.ok(publicPaths(content).includes("/resources/product-flyer/"));
  assert.ok(!publicPaths(content).includes("/resources/resource-flyer/"));
  content.resources = [];
  assert.ok(validateContent(content).some((error) => error.includes("PDF must be linked through an approved resource")));
});

test("preview is protected from hosted contexts and normal builds remain independent", () => {
  assert.equal(isAtlasPreview({}), false);
  assert.equal(isAtlasPreview({ MLN_ATLAS_PREVIEW: "1", NEXT_PUBLIC_SITE_URL: "https://example.invalid" }), true);
  assert.throws(() => isAtlasPreview({ MLN_ATLAS_PREVIEW: "1", NEXT_PUBLIC_SITE_URL: "https://example.invalid", CF_PAGES: "1" }), /local build/);
  assert.throws(() => isAtlasPreview({ MLN_ATLAS_PREVIEW: "1", NEXT_PUBLIC_SITE_URL: "https://example.test" }), /local build/);
});

test("official bulletin records are published while review samples remain local-only", () => {
  const local = withLocalPreviewSamples({ MLN_BUILD_MODE: "preview", NEXT_PUBLIC_SITE_URL: "http://localhost:4173" });
  assert.equal(local.MLN_REVIEW_SAMPLES, "1");
  assert.equal(resolveSiteBuild(local).samples, true);

  const optedOut = withLocalPreviewSamples({ MLN_BUILD_MODE: "preview", NEXT_PUBLIC_SITE_URL: "http://localhost:4173", MLN_REVIEW_SAMPLES: "0" });
  assert.equal(optedOut.MLN_REVIEW_SAMPLES, "0");
  assert.equal(resolveSiteBuild(optedOut).samples, false);

  const hosted = withLocalPreviewSamples({ MLN_BUILD_MODE: "preview", NEXT_PUBLIC_SITE_URL: "http://localhost:4173", VERCEL: "1" });
  assert.equal(hosted.MLN_REVIEW_SAMPLES, undefined);
  assert.equal(resolveSiteBuild(hosted).samples, false);
  assert.throws(() => resolveSiteBuild({ ...local, VERCEL: "1" }), /limited to local previews/);

  assert.deepEqual(approved.bulletins.map((entry) => [entry.isDemo, entry.publication]), [
    [false, "published"], [false, "published"], [false, "published"],
  ]);
  assert.equal(publishedBulletins(approved.bulletins, "2030-01-01").length, 3);
  const reviewSample = { ...approved.bulletins[0], id: "local-review-sample", slug: "local-review-sample", isDemo: true };
  assert.equal(publishedBulletins([reviewSample], "2030-01-01").length, 0);
});
