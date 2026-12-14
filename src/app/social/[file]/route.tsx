import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getPublicContentSource, getPublicResources } from "@/lib/content-source";
import { publishedBulletins, publishedProducts } from "@/lib/publication";
import { resourceHref } from "@/lib/resources";
import { socialCardFile } from "@/lib/social-card";
import type { ContentImage } from "@/types/content";

export const dynamic = "force-static";

// resvg accepts the source PNGs for these approved WebP derivatives.
const sourceArtwork = new Map([
  ["/images/voltshield-product-cutout.webp", "/images/voltshield-product-cutout.png"],
  ["/images/cardiovolt-product-cutout.webp", "/images/cardiovolt-product-cutout.png"],
  ["/images/voltshield-product-line-bulletin.webp", "/images/voltshield-product-line-bulletin.png"],
]);

function cards() {
  const source = getPublicContentSource();
  const entries = new Map<string, { title: string; category: string; image?: ContentImage | null }>();
  function add(path: string, title: string, category: string, image?: ContentImage | null) {
    const file = socialCardFile(path);
    if (file) entries.set(file, { title, category, image });
  }
  add("/", "Modern Life Network Incorporated", "Company showroom");
  add("/about/", source.getAboutPage().hero.title, "Company profile");
  add("/services/", source.getServicesPage().hero.title, "Services");
  add("/products/", source.getProductsPage().hero.title, "Product collection");
  add("/contact/", source.getContactPage().hero.title, "Company information");
  add("/bulletin/", source.getBulletinPage().title, "Bulletin Board");
  add("/resources/", "Resource center", "Public documents");
  for (const product of publishedProducts(source.getProducts())) add(`/products/${product.slug}/`, product.seo?.title ?? product.name, product.category, product.image);
  for (const entry of publishedBulletins(source.getBulletins())) add(`/bulletin/${entry.slug}/`, entry.seo?.title ?? entry.title, entry.category, entry.image);
  for (const resource of getPublicResources()) add(resourceHref(resource), resource.seo?.title ?? resource.title, resource.category);
  return entries;
}

export function generateStaticParams() {
  return Array.from(cards().keys(), (file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const card = cards().get((await params).file);
  if (!card) return new Response(null, { status: 404 });
  const mark = await readFile(join(process.cwd(), "public", "images", "mln-mark-transparent.png"));
  const path = card.image ? sourceArtwork.get(card.image.src) ?? card.image.src : undefined;
  const extension = path?.split(".").pop();
  const image = path && extension && ["png", "jpg", "jpeg"].includes(extension)
    ? await readFile(join(process.cwd(), "public", path.slice(1))) : undefined;
  const fontSize = card.title.length > 100 ? 38 : card.title.length > 62 ? 48 : 62;

  /* eslint-disable @next/next/no-img-element -- Satori renders canvas JSX with data URIs, outside the browser. */
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
    backgroundColor: "#102a33", color: "#f3fcfd", padding: "64px 72px", borderBottom: "10px solid #62d0d2", fontFamily: "Arial, sans-serif" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 27, color: "#a6e2e0" }}>
      <img src={`data:image/png;base64,${mark.toString("base64")}`} alt="" width={68} height={68} style={{ objectFit: "contain" }} />
      <span>Modern Life Network Incorporated</span>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 30, flexGrow: 1 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, width: image ? 682 : 1040 }}>
        <span style={{ fontSize: 25, color: "#a6e2e0" }}>{card.category}</span>
        <span style={{ fontSize, fontWeight: 700, lineHeight: 1.12 }}>{card.title}</span>
      </div>
      {image && <img src={`data:image/${extension === "jpg" ? "jpeg" : extension};base64,${image.toString("base64")}`} alt="" width={330} height={370} style={{ objectFit: "contain", flexShrink: 0 }} />}
    </div>
  </div>, { width: 1200, height: 630 });
  /* eslint-enable @next/next/no-img-element */
}
