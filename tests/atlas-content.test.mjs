import assert from "node:assert/strict";
import test from "node:test";
import approved from "../src/content/approved.json" with { type: "json" };
import { isAtlasPreview } from "../src/content/preview.mjs";
import { indexablePaths, inspectReferences, isPublicAssetPath, isSafeContentHref, publicPaths, validateContent } from "../src/content/schema.mjs";

test("the migration preserves the documented variants and excludes local review routes from public indexing", () => {
  assert.deepEqual(validateContent(approved), []);
  const voltShield = approved.products.find(({ id }) => id === "product-voltshield");
  assert.deepEqual(voltShield.variants.map(({ name, specifications }) => [name, specifications.capacitance]), [
    ["30 µF", 30], ["60 µF", 60], ["120 µF", 120],
  ]);
  const originalPath = "/products/electric-current-correctors/";
  const demoPath = `/bulletin/${approved.bulletins[0].slug}/`;
  assert.ok(publicPaths(approved).includes(originalPath));
  assert.ok(publicPaths(approved, { samples: true }).includes(demoPath));
  assert.ok(!publicPaths(approved).includes(demoPath));
  assert.ok(!indexablePaths(approved).includes(demoPath));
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
  const capacitor = bad.products.find((item) => item.id === "product-capacitor-banks");
  assert.ok(capacitor, "The retained capacitor-bank detail record is part of the approved fixture.");
  capacitor.slug = bad.products[0].slug;
  bad.homepage.visibility = { products: false };
  const errors = validateContent(bad);
  assert.ok(errors.some((error) => error.includes("unknown product ID missing-model")));
  assert.ok(errors.some((error) => error.includes("Duplicate products slug") && error.includes(bad.products[0].slug)));
  assert.ok(errors.some((error) => error.includes("unavailable content route /products/capacitor-banks-power-factor-correction/")));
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
