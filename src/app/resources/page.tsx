import { SilvaPage } from "@/components/silva/page-frame";
import { ResourceList } from "@/components/silva/resource-list";
import { getPublicResources } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";

const title = "Resource center";
const description = "Browse public product documents, catalogs and corporate resources released by MLN.";
export const metadata = createPageMetadata({ title, description, pathname: "/resources/" });

export default function ResourcesPage() {
  return <SilvaPage title={title} description={description}><ResourceList resources={getPublicResources()} /></SilvaPage>;
}
