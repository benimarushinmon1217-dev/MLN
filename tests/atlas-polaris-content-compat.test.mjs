import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { contentPath, saveJson } from "../studio/core.mjs";
import { createDraftStore } from "../studio/drafts.mjs";
import { assertContent } from "../studio/health.mjs";
import { publicPaths, validateContent } from "../src/content/schema.mjs";

function syntheticAtlasContent() {
  const longTitle = `Industrial Capacitor System ${"A".repeat(180)}`;
  const longService = `Power Factor Diagnostics & Field Audit ${"B".repeat(180)}`;
  const longBulletin = `Engineering & Regulatory Compliance Update ${"C".repeat(180)}`;

  return {
    schemaVersion: 1,
    company: {
      statusLabel: "Synthetic Test Fixture",
      title: "MLN Compatibility Fixture Co",
      description: "Short.",
      detail: "D".repeat(1200),
    },
    navigation: [
      { label: "Home", href: "/" },
      { label: "Products", href: "/products/" },
      { label: "Contact", href: "/contact/" },
    ],
    homepage: {
      hero: {
        eyebrow: "Showroom",
        title: "Precision power",
        titleAccent: "fixture",
        description: "Short.",
        tagline: "",
        note: "",
        actions: [
          { label: "Products", href: "/products/" },
          { label: "Contact", href: "/contact/" },
        ],
      },
      audiences: { eyebrow: "Paths", title: "Paths", description: "Empty paths fixture.", paths: [] },
      products: { eyebrow: "Catalog", title: "Products", description: "Catalog.", viewAll: { label: "Products", href: "/products/" } },
      services: { eyebrow: "Services", title: "Services", description: "Services.", viewAll: { label: "Services", href: "/services/" } },
      bulletin: { eyebrow: "Updates", title: "Bulletin", description: "Updates.", viewAll: { label: "Bulletin", href: "/bulletin/" } },
      finalCta: {
        eyebrow: "Inquire",
        title: "Contact MLN",
        description: "Inquire.",
        actions: [{ label: "Contact", href: "/contact/" }, { label: "Products", href: "/products/" }],
      },
      featuredProductIds: [],
      featuredServiceIds: [],
      featuredBulletinIds: [],
      visibility: { audiences: false, company: true, products: true, services: false, bulletin: false, finalCta: true },
    },
    aboutPage: {
      hero: { eyebrow: "About", title: "About", description: "Intro." },
      overview: { label: "Overview", title: "Overview", description: "Short." },
      purpose: "Purpose.",
      mission: "Mission.",
      vision: "Vision.",
      values: [],
      leadership: [],
      registration: [],
      certificate: { src: "/images/fixture-cert.webp", alt: "Certificate" },
      cta: { eyebrow: "Products", title: "Explore", description: "Browse.", action: { label: "Products", href: "/products/" } },
      showLeadership: false,
      showRegistration: false,
      showCertificate: false,
    },
    contactPage: {
      hero: { eyebrow: "Contact", title: "Contact", description: "Contact." },
      information: { label: "Office", title: "Office", description: "Office.", unavailableValue: "Pending confirmation", fields: [] },
      facebook: { label: "Facebook", title: "Message us on Facebook", description: "Inquire.", url: "https://www.facebook.com/example" },
    },
    productsPage: {
      hero: { eyebrow: "Catalog", title: "Products", description: "Catalog." },
      notice: "Notice.",
      cta: { eyebrow: "Inquiry", title: "Ask MLN", description: "Reach out.", action: { label: "Contact", href: "/contact/" } },
    },
    servicesPage: {
      hero: { eyebrow: "Services", title: "Services", description: "Services." },
      notice: "Notice.",
      cta: { eyebrow: "Support", title: "Inquire", description: "Ask.", action: { label: "Contact", href: "/contact/" } },
    },
    bulletinPage: { eyebrow: "Updates", title: "Bulletin Board", description: "News.", notice: "Notice." },
    settings: { siteName: "MLN Fixture", defaultDescription: "Fixture site", indexable: false },
    products: [
      {
        id: "long-multi-variant",
        slug: "long-multi-variant",
        order: 10,
        name: longTitle,
        shortDescription: "Short.",
        category: "Capacitor Systems",
        categoryId: "capacitor-systems",
        kind: "electrical",
        image: { src: "/images/wide-banner.webp", alt: "Wide image" },
        isPlaceholder: false,
        publication: "published",
        showInListings: true,
        variants: [15, 30, 45, 60, 90, 120].map((uf) => ({
          id: `${uf}-uf`,
          name: `${uf} µF Heavy Duty`,
          specifications: { capacitance: uf },
        })),
      },
      {
        id: "no-media-minimal",
        slug: "no-media-minimal",
        order: 20,
        name: "Bare Electrical Relay Module",
        shortDescription: "R".repeat(380),
        category: "Capacitor Systems",
        categoryId: "capacitor-systems",
        kind: "electrical",
        image: null,
        isPlaceholder: false,
        publication: "published",
        showInListings: true,
      },
      {
        id: "supplement-tall-art",
        slug: "supplement-tall-art",
        order: 30,
        name: "Cardio Formulation Pack",
        shortDescription: "Daily supplement.",
        category: "Supplements",
        categoryId: "supplements",
        kind: "supplement",
        image: { src: "/images/tall-bottle.webp", alt: "Tall bottle" },
        isPlaceholder: false,
        publication: "published",
        showInListings: true,
        specifications: { packCount: 60 },
      },
      {
        id: "retired-placeholder",
        slug: "retired-placeholder",
        order: 40,
        name: "Retired Prototype Concept",
        shortDescription: "Not published.",
        category: "Capacitor Systems",
        categoryId: "capacitor-systems",
        kind: "electrical",
        image: null,
        isPlaceholder: true,
        showInListings: false,
      },
    ],
    services: [
      {
        id: "svc-long",
        slug: "svc-long",
        name: longService,
        shortDescription: "Field verification.",
        iconLabel: "01",
        publication: "published",
      },
    ],
    bulletins: [
      {
        id: "bul-long",
        slug: "bul-long",
        title: longBulletin,
        category: "Notice",
        publicationDate: "2026-10-15",
        shortDescription: "Summary.",
        image: null,
        featured: false,
        isDemo: false,
        publication: "published",
      },
    ],
    resources: [],
  };
}

test("Section 7.5 ATLAS-to-public schema, health, and route compatibility under extreme synthetic content", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mln-polaris-compat-"));
  const root = path.join(dir, "repo");
  const state = path.join(dir, "state");
  try {
    await mkdir(path.join(root, "src", "content"), { recursive: true });
    await mkdir(path.join(root, "public", "images"), { recursive: true });
    await writeFile(path.join(root, "public", "images", "fixture-cert.webp"), Buffer.from("RIFFcertWEBP"));
    await writeFile(path.join(root, "public", "images", "wide-banner.webp"), Buffer.from("RIFFwideWEBP"));
    await writeFile(path.join(root, "public", "images", "tall-bottle.webp"), Buffer.from("RIFFtallWEBP"));
    await mkdir(state, { recursive: true });

    const fixture = syntheticAtlasContent();
    assert.deepEqual(validateContent(fixture), []);
    assertContent(fixture);

    await saveJson(path.join(root, contentPath), fixture);
    const drafts = createDraftStore({ root, state });
    const loadedDraft = await drafts.get();
    assert.equal(loadedDraft.content.products.length, 4);

    const routes = publicPaths(fixture);
    assert.ok(routes.includes("/products/long-multi-variant/"));
    assert.ok(routes.includes("/products/no-media-minimal/"));
    assert.ok(routes.includes("/bulletin/bul-long/"));
    assert.equal(routes.includes("/products/retired-placeholder/"), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
