import type { Product, ProductSpecifications } from "../types/content";

export const compareLimit = 4;
export const shortlistLimit = 20;
export const shortlistKey = "mln-shortlist-v1";
export const missingSpecification = "Awaiting MLN confirmation";

export const specificationFields = [
  { id: "capacitance", name: "Capacitance", unit: "µF", kind: "electrical" },
  { id: "ratedVoltage", name: "Rated voltage", unit: "V", kind: "electrical" },
  { id: "frequency", name: "Frequency", unit: "Hz", kind: "electrical" },
  { id: "phase", name: "Phase", unit: "", kind: "electrical" },
  { id: "tolerance", name: "Capacitance tolerance", unit: "%", kind: "electrical" },
  { id: "packCount", name: "Pack size", unit: "capsules", kind: "supplement" },
] as const;

export type ProductChoice = Pick<Product, "slug" | "category" | "categoryId" | "kind" | "image"> & {
  id: string;
  productId: string;
  title: string;
  href: string;
  specifications: ProductSpecifications;
  applications: string[];
  resourceIds: string[];
};

export function productHref(slug: string, variant?: string) {
  return `/products/${slug}/${variant ? `#variant-${variant}` : ""}`;
}

export function categoryHref(id: string) {
  return `/products/#category-${id}`;
}

export function productChoices(products: Product[], resources: { id: string; productIds?: string[] }[] = []) {
  return products.flatMap((product): ProductChoice[] => {
    const { slug, category, categoryId, kind, image } = product;
    const productId = product.id ?? slug;
    const base = {
      slug, productId, category, categoryId, kind, image,
      applications: product.applications ?? [],
      resourceIds: resources.filter((resource) => resource.productIds?.includes(slug)).map((resource) => resource.id),
    };
    const family = {
      ...base, id: productId, title: product.name, href: productHref(slug), specifications: product.specifications ?? {},
    };
    const variants = (product.variants ?? []).map((variant) => ({
      ...base, id: `${productId}~${variant.id}`, title: `${product.name} · ${variant.name}`,
      href: productHref(slug, variant.id), specifications: { ...product.specifications, ...variant.specifications },
    }));
    return [family, ...variants];
  });
}

export function productCategories(products: Pick<Product, "categoryId" | "category">[]) {
  const categories = new Map(products.map((product) => [product.categoryId, product.category]));
  return Array.from(categories, ([id, label]) => ({ id, label }));
}

export function formatSpecification(choice: Pick<ProductChoice, "kind" | "specifications">, field: typeof specificationFields[number]) {
  if (choice.kind !== field.kind) return "Not applicable";
  const value = choice.specifications[field.id];
  return value === undefined ? missingSpecification : `${value}${field.unit ? ` ${field.unit}` : ""}`;
}

export function validateSelection(values: unknown, validIds: ReadonlySet<string>, limit: number) {
  if (!Array.isArray(values)) return [];
  const unique = new Set<string>();
  for (const value of values.slice(0, 100)) {
    if (typeof value === "string" && validIds.has(value)) unique.add(value);
    if (unique.size === limit) break;
  }
  return [...unique];
}

export function parseShortlist(raw: string | null, validIds: ReadonlySet<string>) {
  if (!raw || raw.length > 8192) return [];
  try {
    return validateSelection(JSON.parse(raw), validIds, shortlistLimit);
  } catch {
    return [];
  }
}

export function productSelectionIds(params: URLSearchParams, validIds: ReadonlySet<string>, limit: number) {
  const supplied = params.getAll("items");
  const raw = supplied.length === 1 && supplied[0].length <= 4096 ? supplied[0].split(",").filter(Boolean) : [];
  const ids = validateSelection(raw, validIds, limit);
  return { ids, adjusted: supplied.length > 0 && (ids.length !== raw.length || raw.length === 0) };
}

export function selectionHref(path: "/products/compare/" | "/products/shortlist/" | "/contact/", ids: string[]) {
  return ids.length ? `${path}?${new URLSearchParams({ items: ids.join(",") })}` : path;
}

export function displayChoices<T extends { id: string }>(choices: T[], ids: string[]) {
  const byId = new Map(choices.map((choice) => [choice.id, choice]));
  return ids.flatMap((id) => {
    const choice = byId.get(id);
    return choice ? [choice] : [];
  });
}

export function finderChoices(choices: ProductChoice[], input: URLSearchParams, rules: { id: string; selectionIds: string[] }[]) {
  const capacitances = [...new Set(choices.flatMap((choice) => choice.specifications.capacitance ?? []))].sort((a, b) => a - b);
  const categories = productCategories(choices);
  const requestedCategory = input.get("category");
  const requestedCapacitance = input.get("capacitance");
  const requestedRule = input.get("guide");
  const category = categories.find((item) => item.id === requestedCategory)?.id ?? "";
  const capacitance = capacitances.find((item) => String(item) === requestedCapacitance);
  const rule = rules.find((item) => item.id === requestedRule);
  const adjusted = Boolean((requestedCategory && !category) || (requestedCapacitance && capacitance === undefined) ||
    (requestedRule && !rule));
  const results = choices.filter((choice) => (!category || choice.categoryId === category) &&
    (capacitance === undefined || choice.specifications.capacitance === capacitance) &&
    (!rule || rule.selectionIds.includes(choice.id)) && (capacitance !== undefined || rule || choice.id === choice.productId));
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (capacitance !== undefined) params.set("capacitance", String(capacitance));
  if (rule) params.set("guide", rule.id);
  return { results, category, categories, capacitance, capacitances, rule, adjusted, params };
}
