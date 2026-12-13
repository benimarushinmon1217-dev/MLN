import { createPageMetadata } from "@/lib/metadata";
import { getPublicContentSource } from "@/lib/content-source";
import { ServicesPageContent } from "./services-page-content";
import { PageTransition } from "@/components/layout/page-transition";

export function generateMetadata() {
  const content = getPublicContentSource().getServicesPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/services",
  });
}

export default function ServicesPage() {
  return <PageTransition><ServicesPageContent /></PageTransition>;
}
