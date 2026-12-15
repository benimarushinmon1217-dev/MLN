import Link from "next/link";
import { getProductDiscovery } from "@/lib/content-source";
import { ShortlistNavCount } from "./shortlist-button";

export type ProductToolsPage = "products" | "detail" | "finder" | "compare" | "shortlist" | "resources";

const productToolTabs: Array<{ id: Exclude<ProductToolsPage, "products" | "detail">; href: string; label: string }> = [
  { id: "finder", href: "/products/finder/", label: "Product finder" },
  { id: "compare", href: "/products/compare/", label: "Compare products" },
  { id: "shortlist", href: "/products/shortlist/", label: "Your shortlist" },
  { id: "resources", href: "/resources/", label: "Product resources" },
];

export function ProductToolsNav({ active }: { active: ProductToolsPage }) {
  const validIds = getProductDiscovery().choices.map((choice) => choice.id);
  return (
    <nav className="product-tools-tabs" aria-label="Product navigation">
      <Link
        href="/products/"
        className="product-tools-tabs__link product-tools-tabs__link--back"
        aria-current={active === "products" ? "page" : undefined}
        aria-label={active === "products" ? "All products" : "Back to all products"}
        prefetch={false}
      >
        {active !== "products" && <span aria-hidden="true">←</span>}
        <span>All products</span>
      </Link>
      {productToolTabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          className="product-tools-tabs__link"
          aria-current={active === tab.id ? "page" : undefined}
          prefetch={false}
        >
          <span>{tab.label}</span>
          {tab.id === "shortlist" ? <ShortlistNavCount validIds={validIds} /> : null}
        </Link>
      ))}
    </nav>
  );
}
