import assert from "node:assert/strict";
import test from "node:test";
import { announcementFeed } from "../src/lib/announcement-feed";
import { serializeJsonLd } from "../src/lib/json-ld";
import { inquiryDetails } from "../src/lib/inquiry";
import {
  compareLimit, compareRows, comparisonHref, comparisonSummary, finderChoices, formatSpecification,
  mergeSelectionIds, missingSpecification, moveSelectionItem, parseShortlist, productChoices,
  productDetailSpecifications, productSelectionIds, selectionHref, specificationFields, summaryFact,
} from "../src/lib/product-discovery";
import {
  approvedResources, approvedRules, channelHref, detailParams, orderBulletins, publishedBulletins, publishedProducts, publishedServices,
  safeContentLink, type PublicResource,
} from "../src/lib/publication";
import { filterResources, printableSections, resourceFormat, resourceHref, resourceSize } from "../src/lib/resources";
import { buildSearchIndex, searchEntries, suggestSearch } from "../src/lib/showroom-search";
import { socialCardFile } from "../src/lib/social-card";
import type { AboutPageContent, BulletinEntry, Product, Service } from "../src/types/content";
import { products as approvedProducts } from "../src/content/products";

const product: Product = {
  id: "test-hardware", slug: "example-hardware", name: "Example hardware", shortDescription: "Sample fixture",
  category: "Test hardware", categoryId: "hardware", kind: "electrical", image: null, isPlaceholder: false,
  variants: [30, 60, 120].map((number) => ({ id: `${number}-uf`, name: `${number} µF`, specifications: { capacitance: number } })),
};
const service: Service = { name: "Fixture electrical review", shortDescription: "Load assessment", iconLabel: "01" };
const bulletin: BulletinEntry = {
  title: "Fixtures & test updates", slug: "fixture-update", category: "Fixture & verification", publicationDate: "2026-01-01",
  shortDescription: "Published <summary> text", image: null, featured: false, isDemo: false, publication: "published",
};
const sheet: PublicResource = { id: "fixture-sheet", kind: "product-sheet", title: "Fixture technical sheet", description: "Readings",
  category: "Specification sheet", publication: "published", productIds: [product.slug], revision: "v1" };

test("publication and static detail inputs exclude private records, drafts, withdrawn samples and concepts", () => {
  assert.deepEqual(publishedProducts([product, { ...product, publication: "archived" }, { ...product, isPlaceholder: true }]), [product]);
  assert.deepEqual(publishedServices([service, { ...service, isSample: true }]), [service]);
  assert.deepEqual(publishedBulletins([bulletin, { ...bulletin, isDemo: true }, { ...bulletin, publication: "private" }, { ...bulletin, publication: "draft" }]), [bulletin]);
  assert.deepEqual(detailParams([]), [{ slug: "_unpublished" }]);
});

test("search indexes every public kind and ranks normalized capacitance queries", () => {
  const index = buildSearchIndex({ products: [product], services: [service], bulletins: [bulletin], resources: [sheet],
    company: [{ title: "Company profile", href: "/about/", description: "Identity", kind: "Company" }] });
  assert.deepEqual(new Set(index.map(({ kind }) => kind)), new Set(["Product", "Variant", "Category", "Service", "Announcement", "Resource", "Company"]));
  assert.equal(searchEntries(index, "60μF")[0].href, "/products/example-hardware/#variant-60-uf");
  assert.equal(searchEntries(index, "TECHNICAL SHEET", "Resource")[0].title, sheet.title);
  assert.deepEqual(searchEntries(index, "  --  "), []);
  assert.deepEqual(searchEntries(index, "impossible unknown token"), []);
});

test("variant searches retain their parent name and suggestions use indexed content", () => {
  const volt = { ...product, name: "VoltShield" };
  const withdrawn = { ...product, id: "withdrawn", slug: "withdrawn", name: "Withdrawn fixture", publication: "archived" as const };
  const index = buildSearchIndex({ products: publishedProducts([volt, withdrawn]), services: [service],
    bulletins: [], resources: [sheet], company: [] });
  for (const value of [30, 60, 120]) {
    const hit = searchEntries(index, `VoltShield ${value} µF`)[0];
    assert.equal(hit.href, `/products/example-hardware/#variant-${value}-uf`);
    assert.match(hit.title, /VoltShield/);
    assert.equal(searchEntries(index, `${value}μF`)[0].href, hit.href);
  }
  assert.equal(searchEntries(index, "electrical review", "Service")[0].href, "/services/#service-01");
  assert.equal(searchEntries(index, "technical sheet", "Resource")[0].href, "/resources/fixture-sheet/");
  assert.deepEqual(searchEntries(index, "Withdrawn fixture"), []);
  assert.equal(suggestSearch([{ href: "/products/", title: "VoltShield", description: "", kind: "Product" }],
    "VoltSheild"), "voltshield");
  assert.equal(suggestSearch(index, "zzzzzzzzzz"), undefined);
  assert.equal(suggestSearch(index, "60 µF", "Service"), undefined);
  assert.equal(formatSpecification(productChoices([volt])[0], specificationFields[1]), missingSpecification);
});

test("comparison keeps stable IDs, explicit missing readings and units", () => {
  const choices = productChoices([product]);
  assert.equal(choices.length, 3);
  assert.equal(choices[1].id, "test-hardware~60-uf");
  assert.equal(choices[1].title, "60 µF");
  assert.equal(formatSpecification(choices[1], specificationFields[0]), "60 µF");
  assert.equal(formatSpecification(choices[1], specificationFields[1]), missingSpecification);
  assert.equal(formatSpecification(choices[1], specificationFields[5]), "Not applicable");
  assert.equal(productChoices([{ ...product, slug: "renamed-hardware" }])[1].id, choices[1].id);
});

test("product details avoid pending placeholders duplicated by documented values", () => {
  const additionalSpecifications = [
    { label: "Rated voltage", value: "220–240 V AC" },
    { label: "Rated frequency", value: "60 Hz" },
    { label: "Primary protection", value: "10 A fuse" },
  ];
  const detail = productDetailSpecifications({ ...product, additionalSpecifications });
  assert.equal(detail.fields.some((field) => field.id === "ratedVoltage"), false);
  assert.equal(detail.fields.some((field) => field.id === "frequency"), false);
  assert.equal(detail.fields.some((field) => field.id === "phase"), true);
  assert.deepEqual(detail.additionalSpecifications, additionalSpecifications);

  const structured = productDetailSpecifications({
    ...product,
    specifications: { ratedVoltage: 220 },
    additionalSpecifications: [{ label: "Rated voltage", value: "220–240 V AC" }],
  });
  assert.equal(structured.fields.some((field) => field.id === "ratedVoltage"), true);
  assert.deepEqual(structured.additionalSpecifications, []);
});

test("VoltShield records shared frequency once and keeps it available to variant discovery", () => {
  const voltShield = approvedProducts.find(({ slug }) => slug === "electric-current-correctors");
  assert.ok(voltShield);
  assert.equal(voltShield.specifications?.frequency, 60);
  assert.equal(voltShield.additionalSpecifications?.some(({ label }) => /frequency/i.test(label)), false);
  assert.deepEqual(voltShield.variants?.map(({ specifications }) => specifications.frequency), [undefined, undefined, undefined]);

  const detail = productDetailSpecifications(voltShield);
  const frequencyFields = detail.fields.filter((field) => field.id === "frequency");
  assert.equal(frequencyFields.length, 1);
  assert.equal(formatSpecification({
    kind: voltShield.kind,
    specifications: voltShield.specifications ?? {},
  }, frequencyFields[0]), "60 Hz");

  const variants = productChoices([voltShield]);
  assert.equal(variants.length, 3);
  assert.deepEqual(variants.map(({ specifications }) => specifications.frequency), [60, 60, 60]);
  assert.deepEqual(variants.map(({ specifications }) => specifications.capacitance), [30, 60, 120]);
});

test("finder only matches documented attributes and validates approved guidance references", () => {
  const choices = productChoices([product]);
  assert.deepEqual(finderChoices(choices, new URLSearchParams("category=hardware&capacitance=120"), []).results.map(({ id }) => id), ["test-hardware~120-uf"]);
  const families = productChoices([product], [], { includeFamilies: true });
  assert.deepEqual(finderChoices(families, new URLSearchParams(), []).results.map(({ id }) => id), ["test-hardware"]);
  assert.deepEqual(finderChoices(families, new URLSearchParams("capacitance=60"), []).results.map(({ id }) => id), ["test-hardware~60-uf"]);
  assert.equal(finderChoices(choices, new URLSearchParams("capacitance=6e1&guide=old"), []).adjusted, true);
  const valid = new Set(choices.map(({ id }) => id));
  const rule = { id: "approved-fixture", label: "Fixture rule", explanation: "Fixture criteria", publication: "published" as const, selectionIds: [choices[1].id] };
  assert.equal(approvedRules([rule, { ...rule, publication: "draft" }], valid).length, 1);
  assert.throws(() => approvedRules([{ ...rule, selectionIds: ["unknown"] }], valid));
  assert.equal(finderChoices(choices, new URLSearchParams("guide=approved-fixture"), [rule]).results[0].id, choices[1].id);
});

test("shortlist storage and share URLs reject malformed, parent-family, and obsolete entries", () => {
  const ids = new Set(productChoices([product]).map(({ id }) => id));
  const saved = parseShortlist('["test-hardware","invalid",25,"test-hardware~60-uf","test-hardware~120-uf"]', ids);
  assert.deepEqual(saved, ["test-hardware~60-uf", "test-hardware~120-uf"]);
  assert.deepEqual(parseShortlist('{"wrong":true}', ids), []);
  assert.deepEqual(parseShortlist("[invalid", ids), []);
  const link = new URL(selectionHref("/products/shortlist/", saved), "https://example.invalid");
  assert.deepEqual(productSelectionIds(link.searchParams, ids, compareLimit), { ids: saved, adjusted: false });
  assert.deepEqual(productSelectionIds(new URLSearchParams("items=bad&items=test-hardware~60-uf"), ids, compareLimit), { ids: [], adjusted: true });
  assert.deepEqual(productSelectionIds(new URLSearchParams("items=test-hardware,test-hardware~60-uf"), ids, compareLimit), { ids: ["test-hardware~60-uf"], adjusted: true });
});

test("resource filters and printable specifications consume shared records without invented values", () => {
  assert.deepEqual(filterResources([sheet], "TECHNICAL", "Specification sheet"), [sheet]);
  assert.deepEqual(filterResources([sheet], "technical", "Manual"), []);
  assert.equal(resourceHref(sheet), "/resources/fixture-sheet/");
  assert.equal(resourceSize(1536), "2 KB");
  assert.equal(resourceFormat(sheet), "Printable page");
  assert.equal(approvedResources([sheet, { ...sheet, publication: "private" }], [product]).length, 1);
  assert.throws(() => approvedResources([{ ...sheet, productIds: ["unavailable"] }], [product]));
  const sections = printableSections(sheet, [product], {} as AboutPageContent);
  assert.ok(sections[0].facts?.some(({ value }) => value === missingSpecification));
  assert.equal(sections[2].facts?.[0].value, "60 µF");
});

test("contact actions accept verified channel formats and encode published product summaries", () => {
  const mail = { id: "test-email", label: "Test email", kind: "email" as const, value: "fixture@example.invalid", verified: true };
  const resource = inquiryDetails(productChoices([product]).slice(0, 1), "https://example.invalid");
  const href = new URL(channelHref(mail, resource) ?? "https://example.invalid");
  assert.equal(href.protocol, "mailto:");
  assert.equal(href.searchParams.get("subject"), resource.subject);
  assert.equal(href.searchParams.get("body"), resource.body);
  assert.equal(channelHref({ ...mail, verified: false }), undefined);
  assert.equal(channelHref({ ...mail, kind: "social", value: "https://www.facebook.com.example.invalid/profile" }), undefined);
  assert.equal(safeContentLink("//example.invalid"), undefined);
  assert.equal(safeContentLink("/products/../private"), undefined);
});

test("Atom has canonical static IDs, escapes XML and omits private, sample and future posts", () => {
  const xml = announcementFeed([bulletin, { ...bulletin, slug: "draft", publication: "draft" }, { ...bulletin, slug: "sample", isDemo: true },
    { ...bulletin, slug: "future", publicationDate: "2027-12-31" }], new URL("https://example.invalid"), "Fixture Company", new Date("2026-12-12T00:00:00Z"));
  assert.match(xml, /<id>https:\/\/example\.invalid\/bulletin\/fixture-update\/<\/id>/);
  assert.match(xml, /Published &lt;summary&gt; text/);
  assert.match(xml, /term="Fixture &amp; verification"/);
  assert.equal(xml.match(/<entry>/g)?.length, 1);
});

test("bulletin positions follow Studio order within the featured group", () => {
  const first = { ...bulletin, id: "first", slug: "first", title: "First", order: 10, featured: false, publicationDate: "2026-01-01" };
  const second = { ...bulletin, id: "second", slug: "second", title: "Second", order: 20, featured: false, publicationDate: "2026-12-01" };
  const featured = { ...bulletin, id: "featured", slug: "featured", title: "Featured", order: 30, featured: true };
  assert.deepEqual(orderBulletins([second, first, featured]).map((item) => item.id), ["featured", "first", "second"]);
});

test("canonical social-card destinations are deterministic and selection URLs use the fallback card", () => {
  assert.equal(socialCardFile("/"), "company.png");
  assert.equal(socialCardFile("/products/example-hardware/"), "products--example-hardware.png");
  assert.equal(socialCardFile("/products/finder/"), undefined);
  assert.equal(socialCardFile("/products/example-hardware/?utm_source=qr"), undefined);
});

test("comparison rows, summary metrics, shortlist reordering, merging, and share URLs preserve safety bounds", () => {
  const choices = productChoices([product]);
  const rows = compareRows([choices[0], choices[1]]);
  const summary = comparisonSummary(rows, 2);
  assert.equal(summary.itemCount, 2);
  assert.equal(rows[0].id, "capacitance");
  assert.equal(rows[0].differs, true);
  assert.equal(summary.differingRows, 1);
  assert.ok(summary.pendingCells > 0);
  assert.equal(summaryFact(choices[1]), "60 µF documented capacitance");
  assert.equal(summaryFact({ kind: "supplement", specifications: {} }), `Specifications: ${missingSpecification}`);

  assert.deepEqual(moveSelectionItem(["a", "b", "c"], "b", "up"), ["b", "a", "c"]);
  assert.deepEqual(moveSelectionItem(["a", "b", "c"], "b", "down"), ["a", "c", "b"]);
  assert.deepEqual(moveSelectionItem(["a", "b"], "a", "up"), ["a", "b"]);

  const valid = new Set(choices.map((c) => c.id));
  const merged = mergeSelectionIds([choices[0].id], [choices[0].id, choices[1].id, "bad", choices[2].id], valid, 2);
  assert.deepEqual(merged, { ids: [choices[0].id, choices[1].id], added: 1 });

  assert.equal(comparisonHref([choices[0].id, choices[1].id], true), "/products/compare/?items=test-hardware%7E30-uf%2Ctest-hardware%7E60-uf&diff=1");
  assert.equal(comparisonHref([choices[0].id], true), "/products/compare/?items=test-hardware%7E30-uf");
  assert.equal(comparisonHref([]), "/products/compare/");
});

test("AEGIS public surface: serializeJsonLd escapes script/HTML/line-terminator hazards and shortlist rejects poisoned inputs", () => {
  const payload = {
    name: "</script><script>alert(1)</script><!-- --> & test",
    sep: "a\u2028b\u2029c",
  };
  const serialized = serializeJsonLd(payload);
  assert.ok(!serialized.includes("<"));
  assert.ok(!serialized.includes(">"));
  assert.ok(!serialized.includes("&"));
  assert.ok(!serialized.includes("\u2028"));
  assert.ok(!serialized.includes("\u2029"));
  assert.deepEqual(JSON.parse(serialized), payload);

  const valid = new Set(["voltshield"]);
  assert.deepEqual(parseShortlist('["__proto__","constructor","<script>alert(1)</script>","voltshield"]', valid), ["voltshield"]);
  assert.deepEqual(parseShortlist("[" + '"voltshield",'.repeat(1000) + "]", valid), []);
  assert.deepEqual(mergeSelectionIds([], ["__proto__", "toString", "voltshield"], valid, 10), { ids: ["voltshield"], added: 1 });
});

test("POLARIS 7.5 SILVA compatibility: extreme product lengths, missing specs/media, and retired placeholders index and compare cleanly", () => {
  const longName = `Industrial Three-Phase Capacitor Bank Assembly ${"X".repeat(170)}`;
  const bareProduct: Product = {
    id: "bare-relay", slug: "bare-relay", name: "Bare Relay Module",
    shortDescription: "Minimal entry without optional variants or media.",
    category: "Capacitor Systems", categoryId: "capacitor-systems", kind: "electrical",
    image: null, isPlaceholder: false, publication: "published",
  };
  const richProduct: Product = {
    id: "long-hardware", slug: "long-hardware", name: longName,
    shortDescription: "S", category: "Capacitor Systems", categoryId: "capacitor-systems",
    kind: "electrical", image: { src: "/images/wide.webp", alt: "Wide image" },
    isPlaceholder: false, publication: "published",
    variants: [15, 30, 45, 60, 90, 120].map((v) => ({
      id: `${v}-uf`, name: `${v} µF Heavy Duty`, specifications: { capacitance: v },
    })),
  };
  const supplement: Product = {
    id: "tall-supp", slug: "tall-supp", name: "Cardio Formulation Pack",
    shortDescription: "Supplement pack.", category: "Supplements", categoryId: "supplements",
    kind: "supplement", image: { src: "/images/tall.webp", alt: "Tall bottle" },
    isPlaceholder: false, publication: "published", specifications: { packCount: 60 },
  };
  const retired: Product = { ...bareProduct, id: "retired-item", slug: "retired-item", isPlaceholder: true };
  const visible = publishedProducts([richProduct, bareProduct, supplement, retired]);
  assert.equal(visible.length, 3);

  const choices = productChoices(visible);
  assert.equal(choices.length, 8);
  assert.equal(formatSpecification(choices[6], specificationFields[1]), missingSpecification);
  const tableRows = compareRows(choices.slice(0, 4));
  assert.ok(tableRows.length > 0);
  const invalidCap = finderChoices(choices, new URLSearchParams("capacitance=999"), []);
  assert.equal(invalidCap.adjusted, true);
  assert.equal(finderChoices(choices, new URLSearchParams("category=supplements&capacitance=120"), []).results.length, 0);

  const index = buildSearchIndex({
    products: visible,
    services: publishedServices([{ name: `Long Service Title ${"S".repeat(160)}`, shortDescription: "Field check", iconLabel: "01", publication: "published" }]),
    bulletins: publishedBulletins([]),
    resources: [],
    company: [{ title: "MLN Fixture", href: "/about/", description: "Intro", kind: "Company" }],
  });
  assert.equal(searchEntries(index, "120uF")[0].href, "/products/long-hardware/#variant-120-uf");
  assert.match(inquiryDetails(choices.slice(1, 3), "https://example.invalid").body, /Heavy Duty/);
});

test("VELOCITY search and finder scale deterministically on synthetic 200-product catalog", () => {
  const catalog: Product[] = Array.from({ length: 200 }, (_, i) => ({
    id: `synth-product-${i}`,
    slug: `synth-product-${i}`,
    name: `Synthetic Regulator ${i}`,
    shortDescription: `Power factor stabilizing assembly unit ${i} for commercial feeders.`,
    category: i % 2 === 0 ? "Electrical power management" : "Industrial conditioning",
    categoryId: i % 2 === 0 ? "power-management" : "conditioning",
    kind: "electrical",
    image: null,
    isPlaceholder: false,
    publication: "published",
    variants: [30, 60, 120].map((uf) => ({
      id: `${uf}-uf`,
      name: `${uf} µF Unit`,
      specifications: { capacitance: uf },
    })),
  }));
  const choices = productChoices(catalog);
  assert.equal(choices.length, 600);
  const index = buildSearchIndex({ products: catalog, services: [], bulletins: [], resources: [], company: [] });
  const startedAt = performance.now();
  const hits = searchEntries(index, "Regulator 142 60uF");
  const repeatHits = searchEntries(index, "Regulator 88 120uF");
  const elapsedMs = performance.now() - startedAt;
  assert.equal(hits[0].href, "/products/synth-product-142/#variant-60-uf");
  assert.equal(repeatHits[0].href, "/products/synth-product-88/#variant-120-uf");
  assert.ok(elapsedMs < 500, `Expected synthetic 800-choice search scaling under 500ms, took ${elapsedMs.toFixed(1)}ms`);
  assert.equal(finderChoices(choices, new URLSearchParams("category=power-management&capacitance=60"), []).results.length, 100);
});

import { appliances, estimateLoad, matchingCapacitance, parseMonthlyKwh } from "../src/lib/load-calculator";

test("home load estimates use watt-hours and a 30-day month", () => {
  assert.equal(appliances.length, 13);
  assert.deepEqual(estimateLoad([{ quantity: "2", watts: "100", hours: "5" }, { quantity: "1", watts: "1000", hours: "2" }]),
    { connectedWatts: 1200, dailyKwh: 3, monthlyKwh: 90 });
  for (const entry of [
    { quantity: "0", watts: "100", hours: "1" }, { quantity: "1.5", watts: "100", hours: "1" },
    { quantity: "1", watts: "-1", hours: "1" }, { quantity: "1", watts: "100", hours: "25" },
    { quantity: "1", watts: "100", hours: "" }, { quantity: "1", watts: "Infinity", hours: "1" },
  ]) assert.equal(estimateLoad([entry]), null);
  assert.equal(estimateLoad([]), null);
  assert.equal(parseMonthlyKwh("300"), 300);
  assert.equal(parseMonthlyKwh(""), null);
  assert.equal(parseMonthlyKwh("-1"), null);
  const choices = [30, 60, 120].map((capacitance) => ({ specifications: { capacitance } }));
  assert.deepEqual(matchingCapacitance(choices, "60"), [choices[1]]);
  assert.deepEqual(matchingCapacitance(choices, "45"), []);
  assert.deepEqual(matchingCapacitance(choices, ""), []);
});
