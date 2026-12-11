import { createPageMetadata } from "@/lib/metadata";
import { getPublicContentSource } from "@/lib/content-source";
import { ProductsPageContent } from "./products-page-content";

export function generateMetadata() {
  const content = getPublicContentSource().getProductsPage();

  return createPageMetadata({
    title: content.hero.title,
    description: content.hero.description,
    pathname: "/products",
  });
}

export default function ProductsPage() {
  return <ProductsPageContent />;
}