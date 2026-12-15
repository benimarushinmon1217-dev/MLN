import { lstatSync, realpathSync } from "node:fs";
import { basename, join } from "node:path";
import { bulletins } from "@/content/bulletins";
import { companyIntroduction } from "@/content/company";
import {
  aboutPageContent,
  bulletinPageContent,
  contactPageContent,
  homepageContent,
  productsPageContent,
  servicesPageContent,
} from "@/content/pages";
import { products } from "@/content/products";
import { services } from "@/content/services";
import { siteNavigation } from "@/content/navigation";
import { isPublicAssetPath, isSafeContentHref } from "@/content/schema.mjs";
import type { PublicContentSource } from "@/types/content";
import { getApprovedResources, getSiteContentSettings, isAtlasPreview } from "./atlas-content";
import { productChoices, specificationFields } from "./product-discovery";
import {
  approvedResources, approvedRules, channelHref, isLocalSampleBuild, listedPublishedProducts, orderBulletins,
  publishedBulletins, publishedProducts, publishedServices, slugPattern, validDate,
  type PublicResource, type ShowroomPublication,
} from "./publication";

const publication: ShowroomPublication = { resources: [], channels: [], selectionRules: [], translations: [], ...getSiteContentSettings().silva };
const activePublishedProducts = publishedProducts(products);
const productSlugs = new Map(activePublishedProducts.map((product) => [product.id, product.slug]));
const publishedProductSlugSet = new Set(activePublishedProducts.map((product) => product.slug));

function withDisplayOrder<T extends { order?: number }>(records: T[]) {
  return [...records].sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
}

function includeReviewSamples() {
  return isAtlasPreview() || isLocalSampleBuild();
}

const localContentSource: PublicContentSource = {
  getHomepage() {
    return homepageContent;
  },
  getCompanyIntroduction() {
    return companyIntroduction;
  },
  getAboutPage() {
    const review = includeReviewSamples();
    return {
      ...aboutPageContent,
      leadership: review || aboutPageContent.showLeadership ? aboutPageContent.leadership : [],
      registration: review || aboutPageContent.showRegistration ? aboutPageContent.registration : [],
      certificate: review || aboutPageContent.showCertificate ? aboutPageContent.certificate : undefined,
    };
  },
  getProductsPage() {
    return productsPageContent;
  },
  getProducts() {
    return withDisplayOrder(includeReviewSamples() ? products : publishedProducts(products));
  },
  getServicesPage() {
    return servicesPageContent;
  },
  getServices() {
    return withDisplayOrder(includeReviewSamples() ? services : publishedServices(services));
  },
  getBulletinPage() {
    return bulletinPageContent;
  },
  getBulletins() {
    const records = bulletins.map((entry) => ({
      ...entry,
      publication: entry.publication ?? (!entry.isDemo ? "published" as const : undefined),
      productIds: entry.productIds
        ?.map((id) => productSlugs.get(id) ?? id)
        .filter((slug) => publishedProductSlugSet.has(slug)),
    }));
    const available = includeReviewSamples() ? records : publishedBulletins(records);
    return orderBulletins(available);
  },
  getContactPage() {
    if (getVerifiedChannels().length) return contactPageContent;
    return {
      ...contactPageContent,
      hero: { ...contactPageContent.hero, description: "Find office information and confirmed contact channels for product inquiries, business partnerships and customer assistance." },
    };
  },
  getNavigation() {
    return siteNavigation;
  },
};

export function getPublicContentSource(): PublicContentSource {
  return localContentSource;
}

export function getPublicResources(): PublicResource[] {
  const resources: PublicResource[] = approvedResources(publication.resources, publishedProducts(products));
  const ids = new Set(resources.map((record) => record.id));
  const routes = new Set(resources.map((record) => record.routeSlug ?? record.id));
  for (const record of getApprovedResources()) {
    if (ids.has(record.id) || routes.has(record.slug)) throw new Error(`Duplicate public resource: ${record.id}`);
    ids.add(record.id);
    routes.add(record.slug);
    const publicRoot = realpathSync(join(process.cwd(), "public"));
    const file = join(publicRoot, record.file.slice(1));
    const info = lstatSync(file, { throwIfNoEntry: false });
    if (!info?.isFile() || realpathSync(file) !== file || info.size < 1 || info.size > 25 * 1024 * 1024) {
      throw new Error(`Invalid approved resource file: ${record.id}`);
    }
    const attachedIds = activePublishedProducts.filter((product) => product.resourceIds?.includes(record.id)).map((item) => item.slug);
    const productIds = [...new Set([
      ...attachedIds,
      ...(record.productIds ?? []).map((id) => productSlugs.get(id) ?? id).filter((slug) => publishedProductSlugSet.has(slug)),
    ])];
    resources.push({
      id: record.id, routeSlug: record.slug, kind: "file", publication: "published", filename: basename(record.file),
      title: record.title, description: record.description, category: record.category ?? "Resource", revision: record.revision ?? "",
      byteSize: info.size, downloadPath: record.file, productIds, seo: record.seo,
    });
  }
  return resources;
}

export function getVerifiedChannels() {
  const ids = new Set<string>();
  return publication.channels.filter((channel) => channel.verified).map((channel) => {
    if (!slugPattern.test(channel.id) || ids.has(channel.id) || !channelHref(channel)) {
      throw new Error(`Invalid or duplicate verified contact channel: ${channel.id}`);
    }
    ids.add(channel.id);
    return channel;
  });
}

export function getProductDiscovery(options?: { includeFamilies?: boolean }) {
  const choices = productChoices(listedPublishedProducts(products), getPublicResources(), options);
  return { choices, rules: approvedRules(publication.selectionRules, new Set(choices.map((choice) => choice.id))) };
}

export function validateShowroomContent() {
  const productIds = new Set<string>();
  const categories = new Map<string, string>();
  const validStatuses = ["draft", "private", "archived", "published"];
  for (const product of localContentSource.getProducts()) {
    if (!slugPattern.test(product.slug) || productIds.has(product.slug) || !slugPattern.test(product.categoryId) ||
        (categories.has(product.categoryId) && categories.get(product.categoryId) !== product.category) ||
        (product.kind !== "electrical" && product.kind !== "supplement")) {
      throw new Error(`Invalid or duplicate published product: ${product.slug}`);
    }
    productIds.add(product.slug);
    categories.set(product.categoryId, product.category);
    const variants = new Set<string>();
    for (const variant of product.variants ?? []) {
      if (!slugPattern.test(variant.id) || variants.has(variant.id) || !variant.name.trim()) {
        throw new Error(`Invalid or duplicate variant for: ${product.slug}`);
      }
      variants.add(variant.id);
    }
    for (const specifications of [product.specifications, ...product.variants?.map((item) => item.specifications) ?? []]) {
      for (const [id, value] of Object.entries(specifications ?? {})) {
        const field = specificationFields.find((item) => item.id === id && item.kind === product.kind);
        const validValue = id === "phase" ? typeof value === "string" && value.trim() : typeof value === "number" &&
          Number.isFinite(value) && (id === "tolerance" ? value >= 0 : value > 0) && (id !== "packCount" || Number.isInteger(value));
        if (!field || !validValue) throw new Error(`Invalid specification '${id}' for: ${product.slug}`);
      }
    }
    for (const image of [product.image, ...(product.gallery ?? [])]) {
      if (image && (!isPublicAssetPath(image.src) || !image.alt.trim())) {
        throw new Error(`Invalid gallery image for: ${product.slug}`);
      }
    }
    if (product.cta && !isSafeContentHref(product.cta.href)) throw new Error(`Invalid link for: ${product.slug}`);
  }
  const resourceIds = new Set(getPublicResources().map((resource) => resource.id));
  const bulletinIds = new Set<string>();
  for (const entry of localContentSource.getBulletins()) {
    if (!slugPattern.test(entry.slug) || bulletinIds.has(entry.slug) || !validDate(entry.publicationDate) ||
        (entry.cta && !isSafeContentHref(entry.cta.href)) ||
        (entry.image && (!isPublicAssetPath(entry.image.src) || !entry.image.alt.trim())) ||
        entry.productIds?.some((id) => !productIds.has(id)) || entry.resourceIds?.some((id) => !resourceIds.has(id))) {
      throw new Error(`Invalid or duplicate bulletin: ${entry.slug}`);
    }
    bulletinIds.add(entry.slug);
  }
  for (const record of [...publication.resources, ...publication.selectionRules, ...publication.translations]) {
    if (!validStatuses.includes(record.publication)) throw new Error("Invalid SILVA publication status.");
  }
  for (const translation of publication.translations) {
    if (translation.publication === "published") {
      throw new Error("Publish translated records only after the complete locale route and navigation are ready.");
    }
  }
  getVerifiedChannels();
  getProductDiscovery();
}
