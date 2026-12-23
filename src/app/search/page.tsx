import Link from "next/link";
import { SilvaPage } from "@/components/silva/page-frame";
import { SiteSearch } from "@/components/silva/site-search";
import { getPublicContentSource, getPublicResources } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";
import { getPublicSearchIndex } from "@/lib/public-search-index";
import { listedPublishedProducts, publishedServices } from "@/lib/publication";

const title = "Search the Showroom";
const description = "Find products, specifications, services, company information and public resources.";
export const metadata = createPageMetadata({ title, description, pathname: "/search/", noIndex: true });

export default function SearchPage() {
  const source = getPublicContentSource();
  const products = listedPublishedProducts(source.getProducts());
  const services = publishedServices(source.getServices());
  const resources = getPublicResources();
  const entries = getPublicSearchIndex();
  const suggestions = [
    products.find((item) => item.variants?.length)?.variants?.[0].name,
    services[0]?.name, "Company", resources[0]?.title,
  ].filter((item): item is string => Boolean(item));

  return <SilvaPage title={title} description={description}
    kinetic={{ variant: "signal", intensity: "medium", density: "balanced", placement: "left" }}
    contentKinetic={{ variant: "constellation", intensity: "low", density: "sparse", placement: "right" }}>
    <SiteSearch entries={entries} suggestions={suggestions} />
    <nav className="silva-actions" aria-label="Browse site sections">
      <Link href="/products/" prefetch={false}>Products</Link><Link href="/products/finder/" prefetch={false}>Product finder</Link>
      <Link href="/products/compare/" prefetch={false}>Compare products</Link><Link href="/services/" prefetch={false}>Services</Link>
      <Link href="/about/" prefetch={false}>Company</Link><Link href="/bulletin/" prefetch={false}>Bulletin Board</Link>
      <Link href="/resources/" prefetch={false}>Resources</Link>
    </nav>
  </SilvaPage>;
}
