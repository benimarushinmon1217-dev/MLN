import { createPageMetadata } from "@/lib/metadata";
import { getPublicContentSource } from "@/lib/content-source";
import { AboutPageContent } from "./about-page-content";
import { PageTransition } from "@/components/layout/page-transition";

export function generateMetadata() {
  const { hero } = getPublicContentSource().getAboutPage();

  return createPageMetadata({
    title: hero.title,
    description: hero.description,
    pathname: "/about",
  });
}

export default function AboutPage() {
  return <PageTransition><AboutPageContent /></PageTransition>;
}
