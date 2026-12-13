import { createPageMetadata } from "@/lib/metadata";
import { getPublicContentSource } from "@/lib/content-source";
import { BulletinPageContent } from "./bulletin-page-content";
import { PageTransition } from "@/components/layout/page-transition";

export function generateMetadata() {
  const content = getPublicContentSource().getBulletinPage();

  return createPageMetadata({
    title: content.title,
    description: content.description,
    pathname: "/bulletin",
  });
}

export default function BulletinPage() {
  return <PageTransition><BulletinPageContent /></PageTransition>;
}
