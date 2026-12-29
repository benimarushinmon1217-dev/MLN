import { SilvaPage } from "@/components/silva/page-frame";
import { ProductFinder } from "@/components/silva/product-tools";
import { getProductDiscovery } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const title = "Product Finder";
const description = "Explore the MLN collection by product category and documented specifications.";
export const metadata = createPageMetadata({ title, description, pathname: "/products/finder/" });

export default function FinderPage() {
  const { choices, rules } = getProductDiscovery({ includeFamilies: true });
  return <SilvaPage title={title} description={description} eyebrow="Products" productTab="finder"
    kinetic={{ variant: "orbital", intensity: "medium", density: "balanced", placement: "right" }}
    contentKinetic={{ variant: "signal", intensity: "low", density: "sparse", placement: "left" }}>
    <ProductFinder choices={choices} rules={rules} />
  </SilvaPage>;
}
