import type { AboutPageContent, ContentImage, Product } from "../types/content";
import { formatSpecification, missingSpecification, productHref, specificationFields } from "./product-discovery";
import type { PublicResource } from "./publication";
import { searchText } from "./showroom-search";

export function resourceHref(resource: Pick<PublicResource, "id" | "routeSlug">) {
  return `/resources/${resource.routeSlug ?? resource.id}/`;
}

export function resourceFormat(resource: PublicResource) {
  return resource.kind === "file" ? resource.filename.split(".").pop()?.toUpperCase() ?? "File" : "Printable page";
}

export function resourceSize(bytes: number | undefined) {
  if (bytes === undefined) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function filterResources<T extends Pick<PublicResource, "title" | "category" | "description" | "revision">>(records: T[], query: string, category: string) {
  const terms = searchText(query.slice(0, 120)).split(" ").filter(Boolean);
  return records.filter((record) => (!category || record.category === category) &&
    terms.every((term) => searchText([record.title, record.category, record.description, record.revision].join(" ")).includes(term)));
}

type PrintableSection = { title: string; paragraphs?: string[]; facts?: { label: string; value: string }[]; image?: ContentImage | null; href?: string };

export function printableSections(resource: PublicResource, products: Product[], about: AboutPageContent): PrintableSection[] {
  if (resource.kind === "file") return [];
  if (resource.kind === "corporate-profile") return [
    { title: about.overview.title, paragraphs: [about.overview.description, about.purpose], href: "/about/" },
    { title: "Mission and vision", facts: [{ label: "Mission", value: about.mission }, { label: "Vision", value: about.vision }] },
    { title: "Values", facts: about.values.map((value) => ({ label: value.title, value: value.description })) },
    ...(about.leadership.length ? [{ title: "Leadership", facts: about.leadership.map((item) => ({ label: item.name, value: item.position })) }] : []),
    ...(about.registration.length ? [{ title: "Corporate registration", facts: about.registration }] : []),
  ];

  const selected = products.filter((product) => resource.productIds?.length ? resource.productIds.includes(product.slug) : resource.kind === "catalog");
  return selected.flatMap((product) => {
    const shared = {
      title: product.name, href: productHref(product.slug), image: product.image, paragraphs: [product.shortDescription],
      facts: [
        ...specificationFields.filter((field) => field.kind === product.kind &&
          (!product.variants?.length || field.id !== "capacitance" || product.specifications?.capacitance !== undefined)).map((field) => ({
          label: field.name, value: formatSpecification({ kind: product.kind, specifications: product.specifications ?? {} }, field),
        })),
        ...(product.additionalSpecifications ?? []),
        { label: "Approved applications", value: product.applications?.join(", ") || missingSpecification },
      ],
    };
    return [shared, ...(product.variants ?? []).map((variant) => ({
      title: variant.name, href: productHref(product.slug, variant.id),
      facts: specificationFields.filter((field) => variant.specifications[field.id] !== undefined).map((field) => ({
        label: field.name, value: formatSpecification({ kind: product.kind, specifications: variant.specifications }, field),
      })),
    }))];
  });
}
