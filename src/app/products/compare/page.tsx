import { SilvaPage } from "@/components/silva/page-frame";
import { ProductComparison } from "@/components/silva/product-tools";
import { getProductDiscovery } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const title = "Compare products";
const description = "Compare documented specifications, explore product details and prepare questions for MLN.";
export const metadata = createPageMetadata({ title, description, pathname: "/products/compare/" });

export default function ComparePage() {
  const { choices } = getProductDiscovery();
  const variants = choices.filter((choice) => choice.id.includes("~") && choice.specifications.capacitance !== undefined);
  const defaultIds = (variants.length > 1 ? variants : choices).slice(0, 3).map((choice) => choice.id);
  return <SilvaPage title={title} description={description} eyebrow="Products" productTab="compare"
    kinetic={{ variant: "precision", intensity: "medium", density: "balanced", placement: "right" }}
    contentKinetic={{ variant: "circuit", intensity: "low", density: "sparse", placement: "left" }}>
    <ProductComparison choices={choices} defaultIds={defaultIds} />
  </SilvaPage>;
}
