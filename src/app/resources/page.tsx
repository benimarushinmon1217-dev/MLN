import { SilvaPage } from "@/components/silva/page-frame";
import { ResourceList } from "@/components/silva/resource-list";
import { getPublicResources } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const title = "Resource Center";
const description = "Browse public product documents, catalogs and corporate resources released by MLN.";
export const metadata = createPageMetadata({ title, description, pathname: "/resources/" });

export default function ResourcesPage() {
  return <SilvaPage title={title} description={description} productTab="resources"
    kinetic={{ variant: "editorial", intensity: "medium", density: "balanced", placement: "left" }}
    contentKinetic={{ variant: "precision", intensity: "low", density: "sparse", placement: "right" }}>
    <ResourceList resources={getPublicResources()} />
  </SilvaPage>;
}
