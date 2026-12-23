import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import content from "../src/content/approved.json" with { type: "json" };
import { indexablePaths } from "../src/content/schema.mjs";
import { listedPublishedProducts, publishedBulletins, publishedProducts, publishedServices } from "../src/lib/publication-policy.mjs";
import { specificationFields } from "../src/lib/specification-fields.mjs";
import { resolveSiteBuild } from "../src/lib/site-build.mjs";
import { exportFiles } from "./public-files.mjs";
import { exportDirectory, serveStatic } from "./serve-static.mjs";

const mode = process.argv[2] ?? "--preview";
assert.ok(["--preview", "--release"].includes(mode));
const { origin } = resolveSiteBuild({ ...process.env, MLN_BUILD_MODE: mode.slice(2) });
const files = exportFiles(exportDirectory);
const routes = [...files.keys()].filter((name) => /(?:^|\/)index\.html$/.test(name))
  .map((name) => "/" + name.slice(0, -"index.html".length));
const site = await serveStatic();
let browser;
try {
  browser = await chromium.launch({ channel: process.env.MLN_BROWSER_CHANNEL || "chrome" });
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.route("**/*", (route) => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
  const documents = new Map();
  for (const route of routes) {
    const response = await page.goto(site.origin + route);
    assert.equal(response.status(), 200, route);
    documents.set(route, await page.evaluate(() => ({
      heading: document.querySelector("h1")?.textContent,
      price: document.querySelector(".product-detail__copy .product-detail__price")?.textContent,
      ids: [...document.querySelectorAll("[id], a[name]")].map((el) => el.id || el.getAttribute("name")),
      links: [...document.querySelectorAll("a[href]")].map((el) => el.getAttribute("href")),
      canonical: document.querySelector('link[rel="canonical"]')?.href,
      robots: document.querySelector('meta[name="robots"]')?.content,
      json: [...document.querySelectorAll('script[type="application/ld+json"]')].map((el) => JSON.parse(el.textContent)),
      variants: Object.fromEntries([...document.querySelectorAll('[id^="variant-"]')].map((el) => [el.id, el.textContent])),
      rows: [...document.querySelectorAll("tr")].map((el) => el.textContent),
      specs: [...document.querySelectorAll("#product-specifications + dl > div")].map((el) => [
        el.querySelector("dt")?.textContent, el.querySelector("dd")?.textContent,
      ]),
    })));
  }
  const search = JSON.parse(await readFile(new URL("../out/search-index.json", import.meta.url), "utf8")).entries;
  const checkLink = (href, route) => {
    if (!href) return;
    const url = new URL(href, site.origin + route);
    if (url.origin !== site.origin && url.origin !== origin) return;
    const target = documents.get(url.pathname);
    if (!target) {
      assert.ok(files.has(url.pathname.slice(1)), route + " links to missing " + href);
    } else if (url.hash) {
      assert.ok(target.ids.includes(decodeURIComponent(url.hash.slice(1))), route + " links to missing anchor " + href);
    }
  };
  for (const [route, doc] of documents) {
    for (const link of doc.links) checkLink(link, route);
    if (mode === "--preview") {
      assert.match(doc.robots ?? "", /noindex/i, route);
      assert.equal(doc.canonical, undefined, route);
      assert.equal(doc.json.length, 0, route);
    } else if (indexablePaths(content).includes(route)) {
      assert.equal(doc.canonical, new URL(route, origin).href, route);
      assert.doesNotMatch(doc.robots ?? "", /noindex/i, route);
    }
  }
  const sitemap = await readFile(new URL("../out/sitemap.xml", import.meta.url), "utf8");
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const expected = mode === "--release" ? [...new Set([
    ...indexablePaths(content),
    ...(content.settings.silva?.resources ?? []).filter((item) => item.publication === "published" && !item.seo?.noIndex)
      .map((item) => "/resources/" + item.id + "/"),
  ])].map((route) => new URL(route, origin).href) : [];
  assert.deepEqual(new Set(urls), new Set(expected), "Sitemap differs from eligible approved routes");
  for (const entry of search) checkLink(entry.href, "/search/");
  const bulletins = publishedBulletins(content.bulletins);
  const services = publishedServices(content.services);
  for (const [kind, records, title, description] of [
    ["Announcement", bulletins, "title", "shortDescription"],
    ["Service", services, "name", "shortDescription"],
  ]) {
    const entries = search.filter((entry) => entry.kind === kind);
    assert.equal(entries.length, records.length, kind + " search count");
    for (const record of records) {
      assert.ok(entries.some((entry) => entry.title === record[title] && entry.description === record[description]), kind + " " + record[title]);
    }
  }
  const products = listedPublishedProducts(content.products);
  assert.equal(search.filter((entry) => entry.kind === "Product").length, products.length);
  assert.equal(search.filter((entry) => entry.kind === "Variant").length, products.reduce((count, product) => count + (product.variants?.length ?? 0), 0));
  for (const product of publishedProducts(content.products)) {
    const route = "/products/" + product.slug + "/";
    const doc = documents.get(route);
    assert.ok(doc, route);
    assert.equal(doc.heading?.toLowerCase(), product.name.toLowerCase(), route + " heading");
    if (listedPublishedProducts(content.products).includes(product)) {
      assert.ok(search.some((entry) => entry.kind === "Product" && entry.title === product.name && entry.description === product.shortDescription && entry.href === route), route);
    }
    for (const field of specificationFields) {
      const value = product.specifications?.[field.id];
      if (value !== undefined) assert.ok(doc.specs.some(([label, text]) => label === field.name &&
        text === String(value) + (field.unit ? " " + field.unit : "")), route + " " + field.id);
    }
    if (product.priceLabel) assert.ok(doc.price === product.priceLabel, route + " price");
    if (mode === "--release" && !product.seo?.noIndex && content.settings.indexable !== false) {
      const schema = doc.json.find((item) => item["@type"] === "Product");
      assert.ok(schema, route + " Product structured data");
      assert.equal(schema.name, product.name);
      assert.equal(schema.description, product.shortDescription);
      assert.equal(schema.category, product.category);
      assert.equal(schema.url, new URL(route, origin).href);
    }
    for (const variant of product.variants ?? []) {
      const anchor = "variant-" + variant.id;
      const text = doc.variants[anchor];
      assert.ok(text?.includes(variant.name), route + "#" + anchor);
      if (variant.priceLabel) {
        assert.ok(text.includes(variant.priceLabel), route + "#" + anchor + " price");
        if (product.id === content.productsPage.priceTableProductId) {
          assert.ok(documents.get("/products/").rows.some((row) => row.includes(variant.name) && row.includes(variant.priceLabel)), anchor + " listing price");
        }
      }
      if (listedPublishedProducts(content.products).includes(product)) {
        assert.ok(search.some((entry) => entry.kind === "Variant" && entry.href === route + "#" + anchor &&
          entry.title.includes(variant.name)), anchor);
      }
      for (const field of specificationFields) {
        const value = variant.specifications?.[field.id];
        if (value !== undefined) assert.ok(text.includes(String(value) + (field.unit ? " " + field.unit : "")), anchor + " " + field.id);
      }
    }
  }
  console.log(JSON.stringify({ mode, pages: routes.length, searchEntries: search.length, products: products.length,
    variants: products.reduce((count, product) => count + (product.variants?.length ?? 0), 0), result: "PASS" }));
} finally {
  await browser?.close();
  await site.close();
}