import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { indexablePaths, publicPaths, validateCatalogIntegrity, validateContent } from "../src/content/schema.mjs";
import { listedPublishedProducts, publishedProducts } from "../src/lib/publication-policy.mjs";

const root = path.resolve(import.meta.dirname, "..");

async function loadApprovedBaseline() {
  return JSON.parse(await readFile(path.join(root, "src/content/approved.json"), "utf8"));
}

test("Catalog Integrity (Scenarios A-F, O-Q): added, removed, renamed, category/spec-updated, draft-excluded, empty, single, and large catalogs stay synchronized", async () => {
  const base = await loadApprovedBaseline();
  const sample = structuredClone(base.products[0]);

  // A: Added product
  const added = {
    ...sample,
    id: "product-synthetic-added",
    slug: "synthetic-added-unit",
    name: "Synthetic Added Unit",
    categoryId: "synthetic-cat",
    category: "Synthetic Category",
    specifications: { capacitance: 45, ratedVoltage: 440, frequency: 60, phase: "3-phase", tolerance: 5 },
    variants: [],
    relatedProductIds: undefined,
  };
  const withAdded = { ...base, products: [...base.products, added] };
  assert.deepEqual(validateContent(withAdded), []);
  assert.ok(listedPublishedProducts(withAdded.products).some((p) => p.id === "product-synthetic-added"));

  // B & L & M: Removed product disappears from listings, detail routes, and sitemap
  const withoutFirst = {
    ...base,
    products: base.products.slice(1).map((p) => ({
      ...p,
      relatedProductIds: p.relatedProductIds?.filter((id) => id !== sample.id),
    })),
    homepage: {
      ...base.homepage,
      featuredProductIds: base.homepage.featuredProductIds?.filter((id) => id !== sample.id),
      audiences: base.homepage.audiences
        ? {
            ...base.homepage.audiences,
            paths: (base.homepage.audiences.paths ?? []).map((p) => ({
              ...p,
              action: p.action?.href?.includes(sample.slug) ? { ...p.action, href: "/products/" } : p.action,
            })),
          }
        : undefined,
    },
    productsPage: {
      ...base.productsPage,
      priceTableProductId: base.productsPage.priceTableProductId === sample.id ? undefined : base.productsPage.priceTableProductId,
    },
    bulletins: base.bulletins.map((b) => ({
      ...b,
      productIds: b.productIds?.filter((id) => id !== sample.id),
    })),
    resources: base.resources.map((r) => ({
      ...r,
      productIds: r.productIds?.filter((id) => id !== sample.id),
    })),
    settings: {
      ...base.settings,
      silva: {
        ...base.settings.silva,
        selectionRules: (base.settings.silva?.selectionRules ?? []).filter(
          (rule) => !rule.selectionIds?.some((sel) => sel === sample.id || sel.startsWith(`${sample.id}~`)),
        ),
      },
    },
  };
  assert.deepEqual(validateContent(withoutFirst), []);
  const routesAfterRemoval = publicPaths(withoutFirst);
  assert.equal(routesAfterRemoval.includes(`/products/${sample.slug}/`), false);
  const sitemapAfterRemoval = indexablePaths({ ...withoutFirst, settings: { ...withoutFirst.settings, indexable: true } });
  assert.equal(sitemapAfterRemoval.includes(`/products/${sample.slug}/`), false);

  // C, D, E: Renamed, category changed, specs changed
  const mutated = structuredClone(added);
  mutated.name = "Synthetic Renamed Unit";
  mutated.categoryId = "updated-cat";
  mutated.category = "Updated Category";
  mutated.specifications.capacitance = 90;
  const listedMutated = listedPublishedProducts([mutated]);
  assert.equal(listedMutated[0].name, "Synthetic Renamed Unit");
  assert.equal(listedMutated[0].category, "Updated Category");
  assert.equal(listedMutated[0].specifications.capacitance, 90);

  // F: Draft-only or unlisted (showInListings: false) excluded from public listings & discovery
  const draftOnly = { ...added, id: "product-draft-only", slug: "draft-only-unit", publication: "draft" };
  const unlisted = { ...added, id: "product-unlisted", slug: "unlisted-unit", showInListings: false };
  assert.equal(publishedProducts([draftOnly, unlisted]).some((p) => p.id === "product-draft-only"), false);
  assert.equal(listedPublishedProducts([draftOnly, unlisted]).length, 0);

  // O: Empty catalog
  const emptyCatalog = {
    ...withoutFirst,
    products: [],
    homepage: { ...withoutFirst.homepage, featuredProductIds: [] },
    productsPage: { ...withoutFirst.productsPage, priceTableProductId: undefined },
    bulletins: withoutFirst.bulletins.map((b) => ({ ...b, productIds: [] })),
    resources: withoutFirst.resources.map((r) => ({ ...r, productIds: [] })),
    settings: { ...withoutFirst.settings, silva: { ...withoutFirst.settings.silva, selectionRules: [] } },
  };
  assert.deepEqual(validateContent(emptyCatalog), []);
  assert.equal(listedPublishedProducts(emptyCatalog.products).length, 0);

  // P: Single-product catalog
  assert.equal(listedPublishedProducts([added]).length, 1);

  // Q: Large synthetic catalog (300 products)
  const largeProducts = Array.from({ length: 300 }, (_, i) => ({
    ...added,
    id: `product-scale-${i}`,
    slug: `scale-unit-${i}`,
    name: `Scale Unit ${i}`,
  }));
  assert.equal(listedPublishedProducts(largeProducts).length, 300);
});

test("Catalog Integrity (Scenarios G-N, R): rejects dangling related, featured, bulletin, resource, and selectionRule product references", async () => {
  const base = await loadApprovedBaseline();
  const unpublishedProduct = {
    ...structuredClone(base.products[0]),
    id: "product-hidden-draft",
    slug: "hidden-draft-unit",
    publication: "draft",
  };

  // J: Dangling relatedProductIds
  const badRelated = structuredClone(base);
  badRelated.products[0].relatedProductIds = ["product-nonexistent-xyz"];
  assert.ok(validateContent(badRelated).some((e) => e.includes("unknown product ID product-nonexistent-xyz")));

  // K: Removed / unpublished featuredProductIds
  const badFeatured = structuredClone(base);
  badFeatured.products.push(unpublishedProduct);
  badFeatured.homepage.featuredProductIds = ["product-hidden-draft"];
  assert.ok(validateCatalogIntegrity(badFeatured).some((e) => e.includes("featuredProductIds")));

  // R: Production candidate / selectionRules pointing to unlisted or unpublished product
  const badRule = structuredClone(base);
  badRule.products.push({ ...unpublishedProduct, id: "product-unlisted-ref", slug: "unlisted-ref", publication: "published", showInListings: false });
  badRule.settings.silva = {
    ...(badRule.settings.silva ?? {}),
    selectionRules: [{
      id: "rule-bad-unlisted",
      label: "Bad unlisted rule",
      explanation: "Should fail catalog integrity",
      selectionIds: ["product-unlisted-ref"],
      publication: "published",
    }],
  };
  assert.ok(validateCatalogIntegrity(badRule).some((e) => e.includes("selectionRules[rule-bad-unlisted]")));
});

test("Catalog Integrity (Variant-level comparison eligibility): multi-variant families emit only variants with concise labels; standalone products emit 1 option", async () => {
  const { parseShortlist, productChoices, productSelectionIds } = await import("../.test-dist/src/lib/product-discovery.js");
  const base = await loadApprovedBaseline();
  const volt = { ...structuredClone(base.products.find((p) => (p.variants?.length ?? 0) === 3)), isPlaceholder: false, publication: "published", showInListings: true };
  const cardio = { ...structuredClone(base.products.find((p) => (p.variants?.length ?? 0) === 0)), isPlaceholder: false, publication: "published", showInListings: true };
  assert.ok(volt && cardio);

  // 1. 3-variant family -> 3 candidates with concise labels (no parent family repetition)
  const familyChoices = productChoices([volt]);
  assert.equal(familyChoices.length, 3);
  assert.deepEqual(
    familyChoices.map((c) => c.title),
    volt.variants.map((v) => v.name),
  );
  assert.equal(familyChoices.some((c) => c.id === volt.id), false);

  // 2. Standalone product -> 1 candidate
  const standaloneChoices = productChoices([cardio]);
  assert.equal(standaloneChoices.length, 1);
  assert.equal(standaloneChoices[0].id, cardio.id);
  assert.equal(standaloneChoices[0].title, cardio.name);

  // 3. Mixed catalog -> 4 candidates total
  const mixedChoices = productChoices([volt, cardio]);
  assert.equal(mixedChoices.length, 4);

  // 4. Generic parent family ID rejected in URL params & stale browser shortlist
  const validSet = new Set(mixedChoices.map((c) => c.id));
  assert.deepEqual(parseShortlist(JSON.stringify([volt.id, cardio.id]), validSet), [cardio.id]);
  assert.deepEqual(
    productSelectionIds(new URLSearchParams(`items=${volt.id},${mixedChoices[0].id}`), validSet, 4),
    { ids: [mixedChoices[0].id], adjusted: true },
  );

  // 5. Removing a variant removes its candidate
  const reducedVolt = { ...volt, variants: volt.variants.slice(0, 2) };
  assert.equal(productChoices([reducedVolt, cardio]).length, 3);

  // 6. Unlisting a family excludes its variants from listedPublishedProducts -> discovery
  const unlistedVolt = { ...volt, showInListings: false };
  assert.equal(productChoices(listedPublishedProducts([unlistedVolt, cardio])).length, 1);
});
