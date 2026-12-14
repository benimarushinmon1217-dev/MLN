import { SilvaPage } from "@/components/silva/page-frame";
import { ProductShortlist } from "@/components/silva/product-tools";
import { getProductDiscovery } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const title = "Product shortlist";
const description = "Keep track of products and variants for comparison, sharing or an inquiry.";
export const metadata = createPageMetadata({ title, description, pathname: "/products/shortlist/", noIndex: true });

export default function ShortlistPage() {
  const { choices } = getProductDiscovery();
  return <SilvaPage title={title} description={description} eyebrow="Products" productTab="shortlist"
    kinetic={{ variant: "convergence", intensity: "low", density: "sparse", placement: "left" }}
    contentKinetic={{ variant: "editorial", intensity: "low", density: "sparse", placement: "right" }}>
    <ProductShortlist choices={choices} />
  </SilvaPage>;
}
