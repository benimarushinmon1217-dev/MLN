import type { Product, ProductSpecifications } from "../types/content";
import { specificationFields } from "./specification-fields.mjs";

export { specificationFields };

export const compareLimit = 4;
export const shortlistLimit = 20;
export const shortlistKey = "mln-shortlist-v1";
export const missingSpecification = "Awaiting MLN confirmation";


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

export function productChoices(
  products: Product[],
  resources: { id: string; productIds?: string[] }[] = [],
  { includeFamilies = false }: { includeFamilies?: boolean } = {},
) {
  const variantNameCounts = new Map<string, number>();
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      const key = variant.name.trim();
      variantNameCounts.set(key, (variantNameCounts.get(key) ?? 0) + 1);
    }
  }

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
    const variants = (product.variants ?? []).map((variant) => {
      const concise = (variantNameCounts.get(variant.name.trim()) ?? 0) <= 1;
      return {
        ...base,
        id: `${productId}~${variant.id}`,
        title: concise ? variant.name : `${product.name} · ${variant.name}`,
        href: productHref(slug, variant.id),
        specifications: { ...product.specifications, ...variant.specifications },
      };
    });
    if (includeFamilies) return [family, ...variants];
    return variants.length > 0 ? variants : [family];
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

function normalizedSpecificationLabel(label: string) {
  return label.trim().toLowerCase().replace(/^rated\s+/, "");
}

export function productDetailSpecifications(
  product: Pick<Product, "kind" | "specifications" | "additionalSpecifications" | "variants">,
) {
  const variants = product.variants ?? [];
  const additionalSpecifications = product.additionalSpecifications ?? [];
  const fields = specificationFields.filter((field) => field.kind === product.kind &&
    (!variants.length || product.specifications?.[field.id] !== undefined || field.id !== "capacitance"));

  return {
    fields: fields.filter((field) => product.specifications?.[field.id] !== undefined ||
      !additionalSpecifications.some((specification) =>
        normalizedSpecificationLabel(specification.label) === normalizedSpecificationLabel(field.name))),
    additionalSpecifications: additionalSpecifications.filter((specification) =>
      !fields.some((field) => product.specifications?.[field.id] !== undefined &&
        normalizedSpecificationLabel(specification.label) === normalizedSpecificationLabel(field.name))),
  };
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

export type CompareRow = {
  id: string;
  name: string;
  values: string[];
  differs: boolean;
  allPending: boolean;
};

export function compareRows(compared: ProductChoice[]): CompareRow[] {
  const fields = specificationFields.filter((field) => compared.some((item) => item.kind === field.kind));
  const specRows: CompareRow[] = fields.map((field) => {
    const values = compared.map((item) => formatSpecification(item, field));
    return {
      id: field.id,
      name: field.name,
      values,
      differs: compared.length >= 2 && new Set(values).size > 1,
      allPending: values.every((value) => value === missingSpecification || value === "Not applicable"),
    };
  });
  const appValues = compared.map((item) => item.applications.join(", ") || missingSpecification);
  specRows.push({
    id: "applications",
    name: "Approved applications",
    values: appValues,
    differs: compared.length >= 2 && new Set(appValues).size > 1,
    allPending: appValues.every((value) => value === missingSpecification),
  });
  return specRows;
}

export function comparisonSummary(rows: CompareRow[], itemCount: number) {
  return {
    itemCount,
    totalRows: rows.length,
    differingRows: rows.filter((row) => row.differs).length,
    pendingCells: rows.reduce((sum, row) => sum + row.values.filter((value) => value === missingSpecification).length, 0),
  };
}

export function summaryFact(choice: Pick<ProductChoice, "kind" | "specifications">): string {
  if (choice.kind === "electrical" && choice.specifications.capacitance !== undefined) {
    return `${choice.specifications.capacitance} µF documented capacitance`;
  }
  if (choice.kind === "supplement" && choice.specifications.packCount !== undefined) {
    return `${choice.specifications.packCount} capsules per pack`;
  }
  return `Specifications: ${missingSpecification}`;
}

export function moveSelectionItem(ids: string[], id: string, direction: "up" | "down"): string[] {
  const index = ids.indexOf(id);
  if (index === -1) return [...ids];
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= ids.length) return [...ids];
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function mergeSelectionIds(
  existing: string[],
  incoming: string[],
  validIds: ReadonlySet<string>,
  limit: number,
): { ids: string[]; added: number } {
  const base = validateSelection(existing, validIds, limit);
  const next = [...base];
  const seen = new Set(base);
  let added = 0;
  for (const id of incoming) {
    if (next.length >= limit) break;
    if (validIds.has(id) && !seen.has(id)) {
      seen.add(id);
      next.push(id);
      added += 1;
    }
  }
  return { ids: next, added };
}

export function selectionHref(path: "/products/compare/" | "/products/shortlist/" | "/contact/", ids: string[]) {
  return ids.length ? `${path}?${new URLSearchParams({ items: ids.join(",") })}` : path;
}

export function comparisonHref(ids: string[], differencesOnly = false) {
  if (!ids.length) return "/products/compare/";
  const params = new URLSearchParams({ items: ids.join(",") });
  if (differencesOnly && ids.length >= 2) params.set("diff", "1");
  return `/products/compare/?${params}`;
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
