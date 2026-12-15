import { listedPublishedProducts, publishedBulletins, publishedProducts } from "../lib/publication-policy.mjs";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const localPathPattern = /^\/(?:[a-zA-Z0-9][a-zA-Z0-9._-]*\/)*(?:[a-zA-Z0-9][a-zA-Z0-9._-]*)?$/;
const assetPathPattern = /^\/(?:images|videos|downloads|resources|media)\//;
const imagePattern = /\.(?:jpe?g|png|webp|avif)$/;
const videoPattern = /\.mp4$/;
const downloadPattern = /\.(?:pdf|mp4|png|jpe?g|webp|avif)$/;
const reservedProductSlugs = new Set(["compare", "finder", "shortlist", "search"]);
const basePaths = ["/", "/about/", "/products/", "/services/", "/bulletin/", "/contact/", "/search/", "/products/compare/", "/products/finder/", "/products/shortlist/"];
const builtInNoIndex = ["/search/", "/products/shortlist/"];
export const managedAssetPattern = /^\/media\/[a-f0-9]{64}(?:(?:-sm|-thumb)?\.webp|\.(?:pdf|mp4))$/;

export const managedCollections = ["products", "services", "bulletins", "resources"];

function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function isSafeContentHref(value) {
  if (typeof value !== "string" || !value || value.length > 2048 || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return false;
  if (value.startsWith("#")) return /^#[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(value);
  if (value.startsWith("/")) return localPathPattern.test(value.split(/[?#]/, 1)[0]);
  if (/^mailto:[^?]+$/i.test(value)) return /^mailto:[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value);
  if (value.startsWith("tel:")) return /^tel:\+[1-9]\d{6,14}$/.test(value);
  if (!value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch {
    return false;
  }
}

export function isPublicAssetPath(value) {
  return typeof value === "string" && value.length <= 240 && localPathPattern.test(value) && assetPathPattern.test(value) &&
    downloadPattern.test(value) && (!value.startsWith("/media/") || managedAssetPattern.test(value));
}

function check(expected, test) {
  return (value, path, errors) => {
    if (!test(value)) errors.push(`${path}: expected ${expected}`);
  };
}

function optional(rule) {
  return (value, path, errors) => {
    if (value !== undefined) rule(value, path, errors);
  };
}

function nullable(rule) {
  return (value, path, errors) => {
    if (value !== null) rule(value, path, errors);
  };
}

function array(rule, { min = 0, max = 500 } = {}) {
  return (value, path, errors) => {
    if (!Array.isArray(value) || value.length < min || value.length > max) {
      errors.push(`${path}: expected an array with ${min}–${max} entries`);
      return;
    }
    value.forEach((item, index) => rule(item, `${path}[${index}]`, errors));
  };
}

function object(fields) {
  return (value, path, errors) => {
    if (!isRecord(value)) {
      errors.push(`${path}: expected a record`);
      return;
    }
    for (const key of Object.keys(value)) {
      if (!Object.hasOwn(fields, key)) errors.push(`${path}.${key}: unrecognized field`);
    }
    for (const [key, rule] of Object.entries(fields)) rule(value[key], `${path}.${key}`, errors);
  };
}

const textOfLength = (max) => check(`text up to ${max} characters`, (value) =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value));
const label = textOfLength(250);
const description = textOfLength(4000);
const body = textOfLength(40000);
const short = optional(label);
const date = optional(check("a valid YYYY-MM-DD date", isDate));
const bool = check("a boolean", (value) => typeof value === "boolean");
const flag = optional(bool);
const id = check("a lowercase ID such as item-a", (value) => typeof value === "string" && value.length <= 100 && slugPattern.test(value));
const ids = optional(array(id, { max: 100 }));
const integer = check("a nonnegative integer up to 1000000", (value) => Number.isInteger(value) && value >= 0 && value <= 1e6);
const measurement = check("a positive number up to 1000000", (value) => typeof value === "number" && value > 0 && value <= 1e6);
const constant = (...values) => check(values.join(" or "), (value) => values.includes(value));
const asset = (pattern) => check("an approved local asset path", (value) => isPublicAssetPath(value) && pattern.test(value));
const image = object({ src: asset(imagePattern), alt: label });
const galleryImage = object({ src: asset(imagePattern), alt: label, caption: short });
const href = check("an approved-format HTTPS, tel, mailto, or local link", isSafeContentHref);
const https = check("an HTTPS URL without credentials", (value) => isSafeContentHref(value) && value.startsWith("https://"));
const link = object({ label, href });
const actions = array(link, { min: 2, max: 2 });
const note = check("text up to 250 characters or an empty string", (value) => value === "" || typeof value === "string" && value.trim().length > 0 && value.length <= 250 && !/[\u0000-\u001f\u007f]/u.test(value));
const titleDescription = { title: label, description };
const hero = { eyebrow: label, ...titleDescription };
const listing = { hero: object(hero), notice: description, cta: object({ ...hero, action: link }) };
const listingCard = { ...hero, viewAll: link };
const labelValue = object({ label, value: description });
const contactField = object({ id: optional(id), label, value: description });
const seo = object({ title: short, description: optional(textOfLength(400)), image: optional(image), noIndex: flag });
const pageSeo = object(Object.fromEntries([...basePaths, "/resources/"].map((path) => [path, optional(seo)])));
const specs = object({
  capacitance: optional(measurement), ratedVoltage: optional(measurement), frequency: optional(measurement),
  tolerance: optional(check("a percentage above 0 and up to 100", (value) => typeof value === "number" && value > 0 && value <= 100)),
  phase: short, packCount: optional(check("a whole positive count up to 1000000", (value) => Number.isInteger(value) && value > 0 && value <= 1e6)),
});
const ordered = { id, slug: id, order: optional(integer), reviewDate: date };
const publication = optional(constant("published"));
const silvaPolicy = object({
  resources: optional(array(object({
    id, title: label, description, category: label, revision: label, publication: constant("published"),
    kind: constant("product-sheet", "family-brochure", "catalog", "corporate-profile"), productIds: ids,
  }))),
  channels: optional(array(object({
    id, label, kind: constant("email", "phone", "messaging", "social"), value: label, verified: bool,
  }), { max: 20 })),
  selectionRules: optional(array(object({
    id, label, explanation: description, publication: constant("published"),
    selectionIds: array(check("a product or product~variant ID", (value) => typeof value === "string" &&
      value.length <= 201 && value.split("~").length <= 2 && value.split("~").every((part) => slugPattern.test(part))), { min: 1, max: 100 }),
  }), { max: 100 })),
  translations: optional(array(object({
    locale: constant("fil"), sourcePath: href, title: label, description, paragraphs: array(description),
    revision: label, publication: constant("draft", "private", "archived"),
  }))),
});

const approvedShape = object({
  schemaVersion: constant(1),
  homepage: object({
    hero: object({ ...hero, titleAccent: short, tagline: note, note, actions, image: optional(image) }),
    audiences: object({ ...hero, paths: array(object({ ...titleDescription, audience: label, action: link, image: optional(image) }), { max: 20 }) }),
    products: object(listingCard), services: object(listingCard), bulletin: object(listingCard),
    finalCta: object({ ...hero, actions }),
    featuredProductIds: ids, featuredServiceIds: ids, featuredBulletinIds: ids,
    visibility: optional(object({ audiences: flag, company: flag, products: flag, services: flag, bulletin: flag, finalCta: flag })),
  }),
  company: object({ statusLabel: label, ...titleDescription, detail: description }),
  aboutPage: object({
    hero: object(hero), overview: object({ label, ...titleDescription }),
    purpose: description, mission: description, vision: description, tagline: short,
    values: array(object(titleDescription)), leadership: array(object({ name: label, position: label, image })),
    registration: array(labelValue), certificate: image, cta: listing.cta,
    showLeadership: flag, showRegistration: flag, showCertificate: flag,
    video: optional(object({ src: asset(videoPattern), poster: asset(imagePattern), label })),
  }),
  productsPage: object({
    ...listing, priceTableProductId: optional(id),
    packageOptions: optional(array(object({ name: label, price: label, tier: constant("silver", "gold", "diamond"), label }))),
  }),
  servicesPage: object({ ...listing, process: optional(array(object(titleDescription))) }),
  bulletinPage: object({ ...hero, notice: description }),
  contactPage: object({
    hero: object(hero),
    information: object({ label, ...titleDescription, unavailableValue: label, fields: array(contactField) }),
    facebook: object({ label, ...titleDescription, url: https }), links: optional(array(link)), officeImage: optional(image),
  }),
  navigation: array(link, { min: 1, max: 30 }),
  products: array(object({
    ...ordered, name: label, shortDescription: description, priceLabel: short, category: label, categoryId: id,
    kind: constant("electrical", "supplement"), image: nullable(image), isPlaceholder: bool, publication,
    showInListings: flag, pinned: flag, spotlight: flag, body: optional(body), cta: optional(link),
    relatedProductIds: ids, gallery: optional(array(galleryImage, { max: 40 })), resourceIds: ids, seo: optional(seo),
    variantLabel: short, variants: optional(array(object({ id, name: label, specifications: specs, priceLabel: short, flyerGuidance: short }), { max: 50 })),
    specifications: optional(specs), additionalSpecifications: optional(array(labelValue, { max: 50 })), applications: optional(array(label, { max: 50 })),
  })),
  services: array(object({
    ...ordered, name: label, shortDescription: description, priceLabel: short, iconLabel: label, isSample: flag,
    publication, category: short, image: optional(nullable(image)), process: optional(array(object(titleDescription))),
  })),
  bulletins: array(object({
    ...ordered, title: label, category: label, publicationDate: check("a valid YYYY-MM-DD date", isDate), expiresOn: date,
    shortDescription: description, image: nullable(image), featured: bool, isDemo: bool, publication,
    body: optional(body), bodyFormat: optional(constant("plain", "markdown")), cta: optional(link), resourceIds: ids, productIds: ids, seo: optional(seo),
  })),
  resources: array(object({
    ...ordered, title: label, description, file: asset(downloadPattern), category: short, publicationDate: date,
    revision: short, productIds: ids, seo: optional(seo),
  })),
  settings: object({ siteName: label, defaultDescription: description, indexable: flag, socialImage: optional(image), pageSeo: optional(pageSeo), silva: optional(silvaPolicy) }),
});

function scanReferences(value, owner, references) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanReferences(item, `${owner}[${index}]`, references));
    return;
  }
  if (!isRecord(value)) return;

  const relationshipFields = {
    featuredProductIds: "product", relatedProductIds: "product", productIds: "product", priceTableProductId: "product",
    featuredServiceIds: "service", featuredBulletinIds: "bulletin", resourceIds: "resource",
  };
  for (const [key, item] of Object.entries(value)) {
    const path = `${owner}.${key}`;
    const kind = Object.hasOwn(relationshipFields, key) ? relationshipFields[key] : undefined;
    const add = (referenceKind, target) => references.push({ kind: referenceKind, target, owner: path });
    if (kind && Array.isArray(item)) item.filter((id) => typeof id === "string").forEach((id) => add(kind, id));
    else if (kind && typeof item === "string") add(kind, item);
    else if (typeof item === "string" && ["src", "file", "poster"].includes(key)) add("asset", item);
    else if (typeof item === "string" && ["href", "url"].includes(key)) add(isPublicAssetPath(item) ? "asset" : "url", item);
    else if (key === "body" && typeof item === "string" && value.bodyFormat === "markdown") {
      for (const [, href] of item.matchAll(/\[[^\]\n]+\]\(([^\s)]+)\)/g)) add(isPublicAssetPath(href) ? "asset" : "url", href);
    } else scanReferences(item, path, references);
  }
}

export function inspectReferences(content) {
  const references = [];
  scanReferences(content, "content", references);
  return references;
}

function duplicateValues(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return duplicates;
}

function sectionIsVisible(content, hash) {
  const key = { "#audiences": "audiences", "#products": "products", "#services": "services", "#bulletin-board": "bulletin" }[hash];
  return !key || content.homepage.visibility?.[key] !== false;
}

export function validateContent(content) {
  const errors = [];
  approvedShape(content, "content", errors);
  if (errors.length) return errors;

  const allRecords = managedCollections.flatMap((collection) => content[collection]);
  for (const id of duplicateValues(allRecords.map((record) => record.id))) errors.push(`Duplicate stable ID: ${id}`);
  for (const collection of managedCollections) {
    for (const slug of duplicateValues(content[collection].map((record) => record.slug))) errors.push(`Duplicate ${collection} slug: ${slug}`);
  }
  const serviceNumbers = duplicateValues(content.services.map((service) => service.iconLabel));
  for (const label of serviceNumbers) errors.push(`Duplicate service number: ${label}`);
  const categories = new Map();
  for (const product of content.products) {
    if (reservedProductSlugs.has(product.slug)) errors.push(`Reserved product route: ${product.slug}`);
    const previousCategory = categories.get(product.categoryId);
    if (previousCategory && previousCategory !== product.category) errors.push(`Conflicting category labels: ${product.categoryId}`);
    categories.set(product.categoryId, product.category);
    for (const variant of duplicateValues((product.variants ?? []).map((item) => item.id))) errors.push(`Duplicate variant ID in ${product.id}: ${variant}`);
    if (product.relatedProductIds?.includes(product.id)) errors.push(`Product ${product.id} cannot link to itself as related content`);
    const specifications = [product.specifications, ...(product.variants ?? []).map((variant) => variant.specifications)];
    for (const fields of specifications) {
      for (const field of Object.keys(fields ?? {})) {
        if ((field === "packCount") !== (product.kind === "supplement")) errors.push(`Specification '${field}' is incompatible with ${product.id}`);
      }
    }
  }
  for (const bulletin of content.bulletins) {
    if (bulletin.expiresOn && bulletin.expiresOn < bulletin.publicationDate) errors.push(`Bulletin expires before publication: ${bulletin.id}`);
  }
  const targets = {
    product: new Set(content.products.map((item) => item.id)),
    service: new Set(content.services.map((item) => item.id)),
    bulletin: new Set(content.bulletins.map((item) => item.id)),
    resource: new Set(content.resources.map((item) => item.id)),
  };
  const familyRoutes = new Set([
    ...content.products.map((item) => `/products/${item.slug}/`),
    ...content.bulletins.map((item) => `/bulletin/${item.slug}/`),
    ...content.resources.map((item) => `/resources/${item.slug}/`),
  ]);
  const documentPaths = new Set(content.resources.map((item) => item.file));
  for (const { kind, target, owner } of inspectReferences(content)) {
    if (Object.hasOwn(targets, kind) && !targets[kind].has(target)) errors.push(`${owner}: unknown ${kind} ID ${target}`);
    if (kind === "asset" && target.endsWith(".pdf") && !documentPaths.has(target)) errors.push(`${owner}: PDF must be linked through an approved resource`);
    if (kind !== "url") continue;
    if (!isSafeContentHref(target)) {
      errors.push(`${owner}: unsafe content link`);
      continue;
    }
    if (target.startsWith("/") && !target.startsWith("//")) {
      const url = new URL(target, "https://atlas.invalid");
      const path = asDirectory(url.pathname);
      if (/^\/(products|bulletin|resources)\/[a-z0-9-]+\/$/.test(path) && !familyRoutes.has(path) &&
          !(/^\/products\//.test(path) && reservedProductSlugs.has(path.split("/")[2]))) {
        errors.push(`${owner}: unavailable content route ${path}`);
      }
      if (path === "/" && !sectionIsVisible(content, url.hash)) errors.push(`${owner}: links to a hidden homepage section`);
    } else if (target.startsWith("#") && owner.startsWith("content.homepage.") && !sectionIsVisible(content, target)) {
      errors.push(`${owner}: links to a hidden homepage section`);
    }
  }
  errors.push(...validateCatalogIntegrity(content));
  return errors;
}

export function validateCatalogIntegrity(content) {
  const errors = [];
  const activeProducts = publishedProducts(content.products ?? []);
  const activeProductIds = new Set(activeProducts.map((item) => item.id));
  const listedChoiceIds = new Set();
  for (const product of listedPublishedProducts(content.products ?? [])) {
    const pid = product.id ?? product.slug;
    const productVariants = product.variants ?? [];
    if (productVariants.length > 0) {
      for (const variant of productVariants) {
        listedChoiceIds.add(`${pid}~${variant.id}`);
      }
    } else {
      listedChoiceIds.add(pid);
    }
  }

  for (const featuredId of content.homepage?.featuredProductIds ?? []) {
    if (!activeProductIds.has(featuredId)) {
      errors.push(`content.homepage.featuredProductIds: references unpublished or unavailable product ${featuredId}`);
    }
  }
  if (content.productsPage?.priceTableProductId && !activeProductIds.has(content.productsPage.priceTableProductId)) {
    errors.push(`content.productsPage.priceTableProductId: references unpublished or unavailable product ${content.productsPage.priceTableProductId}`);
  }
  for (const bulletin of publishedBulletins(content.bulletins ?? [])) {
    for (const pid of bulletin.productIds ?? []) {
      if (!activeProductIds.has(pid)) {
        errors.push(`content.bulletins[${bulletin.id}].productIds: references unpublished or unavailable product ${pid}`);
      }
    }
  }
  for (const resource of content.resources ?? []) {
    for (const pid of resource.productIds ?? []) {
      if (!activeProductIds.has(pid)) {
        errors.push(`content.resources[${resource.id}].productIds: references unpublished or unavailable product ${pid}`);
      }
    }
  }
  for (const rule of content.settings?.silva?.selectionRules ?? []) {
    if ((rule.publication ?? "published") !== "published") continue;
    for (const selId of rule.selectionIds ?? []) {
      if (!listedChoiceIds.has(selId)) {
        errors.push(`content.settings.silva.selectionRules[${rule.id}]: references unlisted or unpublished selection ${selId}`);
      }
    }
  }
  return errors;
}

function asDirectory(path) {
  return path.endsWith("/") ? path : `${path}/`;
}

export function publicPaths(content, { samples = false, resources = true } = {}) {
  return [
    ...basePaths,
    ...(samples ? content.products : publishedProducts(content.products)).map(({ slug }) => `/products/${slug}/`),
    ...(samples ? content.bulletins : publishedBulletins(content.bulletins)).map(({ slug }) => `/bulletin/${slug}/`),
    ...(resources ? ["/resources/", ...content.resources.map(({ slug }) => `/resources/${slug}/`)] : []),
  ];
}

export function indexablePaths(content, options) {
  if (content.settings.indexable === false) return [];
  const excluded = new Set([
    ...builtInNoIndex,
    ...Object.entries(content.settings.pageSeo ?? {}).filter(([, seo]) => seo?.noIndex).map(([path]) => path),
    ...content.products.filter(({ seo }) => seo?.noIndex).map(({ slug }) => `/products/${slug}/`),
    ...content.bulletins.filter(({ seo }) => seo?.noIndex).map(({ slug }) => `/bulletin/${slug}/`),
    ...content.resources.filter(({ seo }) => seo?.noIndex).map(({ slug }) => `/resources/${slug}/`),
  ]);
  return publicPaths(content, { ...options, samples: false }).filter((path) => !excluded.has(path));
}
