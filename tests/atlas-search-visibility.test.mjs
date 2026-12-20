import assert from "node:assert/strict";
import test from "node:test";
import content from "../src/content/approved.json" with { type: "json" };
import { indexablePaths, publicPaths } from "../src/content/schema.mjs";
import { listedPublishedProducts, publishedBulletins } from "../src/lib/publication-policy.mjs";

test("withdrawn, removed, scheduled and indexing-excluded records stay out of public discovery", () => {
  const product = content.products[0];
  const bulletin = content.bulletins[0];
  const fixture = {
    ...content,
    products: [
      { ...product, slug: "current", publication: "published" },
      { ...product, slug: "withdrawn", publication: "archived" },
      { ...product, slug: "private", publication: "draft" },
      { ...product, slug: "unlisted", showInListings: false },
      { ...product, slug: "no-index", seo: { noIndex: true } },
    ],
    bulletins: [
      { ...bulletin, slug: "current", isDemo: false, publicationDate: "2000-01-01", expiresOn: undefined },
      { ...bulletin, slug: "withdrawn", isDemo: false, publication: "archived", publicationDate: "2000-01-01" },
      { ...bulletin, slug: "future", isDemo: false, publicationDate: "2999-01-01" },
      { ...bulletin, slug: "expired", isDemo: false, publicationDate: "2000-01-01", expiresOn: "2000-01-02" },
      { ...bulletin, slug: "demo", isDemo: true, publicationDate: "2000-01-01" },
    ],
  };
  const paths = publicPaths(fixture);
  const indexed = indexablePaths(fixture);
  assert.ok(paths.includes("/products/current/") && paths.includes("/bulletin/current/"));
  assert.ok(paths.includes("/products/unlisted/"));
  assert.ok(paths.includes("/products/no-index/") && !indexed.includes("/products/no-index/"));
  for (const slug of ["withdrawn", "private"]) assert.ok(!paths.includes("/products/" + slug + "/"));
  for (const slug of ["withdrawn", "future", "expired", "demo"]) assert.ok(!paths.includes("/bulletin/" + slug + "/"));
  assert.ok(!listedPublishedProducts(fixture.products).some(({ slug }) => slug === "unlisted"));
  assert.deepEqual(publishedBulletins(fixture.bulletins, "2026-12-20").map(({ slug }) => slug), ["current"]);
  assert.deepEqual(indexablePaths({ ...fixture, settings: { ...fixture.settings, indexable: false } }), []);
});