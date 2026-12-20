import type { BulletinEntry, Product, Service } from "../types/content";
import type { PublicResource } from "./publication";
import { categoryHref, formatSpecification, productCategories, productChoices, specificationFields } from "./product-discovery";

export const searchKinds = ["Product", "Variant", "Category", "Service", "Announcement", "Company", "Resource"] as const;
export type SearchKind = typeof searchKinds[number];
export type SearchEntry = { href: string; title: string; description: string; kind: SearchKind; keywords?: string };

type PreparedSearchEntry = {
  title: string;
  titleWords: string[];
  keywordWords: string[];
  words: string[];
};

const preparedEntryCache = new WeakMap<SearchEntry, PreparedSearchEntry>();

export function searchText(value: string) {
  return value.toLowerCase().normalize("NFKD")
    .replace(/\p{Mark}/gu, "").replace(/[μµ]/g, "u")
    .replace(/(?<=\d)(?=\p{Letter})/gu, " ")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
}

function prepareSearchEntry(entry: SearchEntry): PreparedSearchEntry {
  const cached = preparedEntryCache.get(entry);
  if (cached) return cached;
  const title = searchText(entry.title);
  const keywords = searchText(entry.keywords ?? "");
  const description = searchText(entry.description);
  const titleWords = title ? title.split(" ") : [];
  const keywordWords = keywords ? keywords.split(" ") : [];
  const prepared: PreparedSearchEntry = {
    title,
    titleWords,
    keywordWords,
    words: `${title} ${keywords} ${description}`.split(" "),
  };
  preparedEntryCache.set(entry, prepared);
  return prepared;
}

export function searchEntries(entries: SearchEntry[], query: string, kind?: SearchKind) {
  const normalized = searchText(query.slice(0, 120));
  const terms = [...new Set(normalized.split(" ").filter(Boolean))].slice(0, 10);
  if (!terms.length) return [];
  const hasDigit = /\d/.test(normalized);
  return entries.filter((entry) => !kind || entry.kind === kind).flatMap((entry) => {
    const { title, titleWords, keywordWords, words } = prepareSearchEntry(entry);
    if (terms.some((term) => !words.some((word) => word === term || (term.length >= 2 && word.startsWith(term))))) {
      return [];
    }
    let score = title === normalized ? 100 : title.includes(normalized) ? 28 : 0;
    for (const term of terms) {
      if (titleWords.includes(term)) score += 10;
      else if (titleWords.some((word) => word.startsWith(term))) score += 6;
      else if (keywordWords.includes(term)) score += 4;
      else score += 1;
    }
    if (entry.kind === "Category") score -= 1;
    if (entry.kind === "Variant" && !hasDigit) score -= 5;
    return [{ entry, score }];
  }).sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title)).map(({ entry }) => entry);
}

function oneEditApart(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  if (a.length === b.length) {
    const mismatches = [...a].flatMap((letter, index) => letter === b[index] ? [] : [index]);
    return mismatches.length === 1 || (mismatches.length === 2 && mismatches[1] === mismatches[0] + 1 &&
      a[mismatches[0]] === b[mismatches[1]] && a[mismatches[1]] === b[mismatches[0]]);
  }
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < shorter.length && shorter[i] === longer[i]) i++;
  return shorter.slice(i) === longer.slice(i + 1);
}

export function suggestSearch(entries: SearchEntry[], query: string, kind?: SearchKind) {
  const terms = searchText(query.slice(0, 120)).split(" ").filter(Boolean);
  const words = [...new Set(entries.filter((entry) => !kind || entry.kind === kind)
    .flatMap((entry) => prepareSearchEntry(entry).words))];
  const unknown = terms.filter((term) => !words.some((word) => word === term || (term.length >= 2 && word.startsWith(term))));
  if (unknown.length !== 1 || !/^[a-z]{4,}$/.test(unknown[0])) return undefined;
  const candidates = words.filter((word) => /^[a-z]{4,}$/.test(word) && oneEditApart(unknown[0], word))
    .map((word) => terms.map((term) => term === unknown[0] ? word : term).join(" "))
    .filter((candidate) => searchEntries(entries, candidate, kind).length > 0);
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function serviceAnchor(service: Pick<Service, "id" | "iconLabel">) {
  return service.id ?? `service-${service.iconLabel}`;
}

export function buildSearchIndex({ products, services, bulletins, resources, company }: {
  products: Product[]; services: Service[]; bulletins: BulletinEntry[]; resources: PublicResource[]; company: SearchEntry[];
}): SearchEntry[] {
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  return [
    ...productChoices(products, [], { includeFamilies: true }).map((choice): SearchEntry => {
      const specs = specificationFields.flatMap((field) => choice.specifications[field.id] === undefined
        ? [] : [`${field.name} ${formatSpecification(choice, field)}`]);
      const parent = bySlug.get(choice.slug)?.name;
      const title = choice.id !== choice.productId && parent && !choice.title.startsWith(parent + " · ")
        ? parent + " · " + choice.title : choice.title;
      return {
        href: choice.href, title, kind: choice.id === choice.productId ? "Product" : "Variant",
        description: choice.id === choice.productId ? bySlug.get(choice.slug)?.shortDescription ?? choice.category : specs.join(" · ") || choice.category,
        keywords: [choice.category, ...specs, ...choice.applications,
          ...(bySlug.get(choice.slug)?.additionalSpecifications ?? []).map((entry) => `${entry.label} ${entry.value}`)].join(" "),
      };
    }),
    ...productCategories(products).map(({ id, label }): SearchEntry => ({ href: categoryHref(id), title: label, description: "Browse products in this category.", kind: "Category" })),
    ...services.map((service): SearchEntry => ({ title: service.name, description: service.shortDescription, kind: "Service", href: `/services/#${serviceAnchor(service)}` })),
    ...bulletins.map((entry): SearchEntry => ({ title: entry.title, description: entry.shortDescription, keywords: entry.category, kind: "Announcement", href: `/bulletin/${entry.slug}/` })),
    ...resources.map((resource): SearchEntry => ({ title: resource.title, description: resource.description, keywords: [resource.category, resource.revision, ...(resource.productIds ?? []).map((id) => bySlug.get(id)?.name)].filter(Boolean).join(" "), kind: "Resource", href: `/resources/${resource.routeSlug ?? resource.id}/` })),
    ...company,
  ];
}
