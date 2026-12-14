import { createPageMetadata } from "@/lib/metadata";
import { getPublicContentSource } from "@/lib/content-source";
import { ContactPageContent } from "./contact-page-content";
import { PageTransition } from "@/components/layout/page-transition";

export async function generateMetadata() {
  const content = getPublicContentSource().getContactPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/contact",
  });
}

export default function ContactPage() {
  return <PageTransition><ContactPageContent /></PageTransition>;
}
