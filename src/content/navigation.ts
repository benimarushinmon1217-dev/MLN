import type { SiteNavigationItem } from "@/types/content";

export const siteNavigation = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/products", label: "Products" },
  { href: "/services", label: "Services" },
  { href: "/bulletin", label: "Bulletin Board" },
  { href: "/contact", label: "Contact Us" },
] as const satisfies readonly SiteNavigationItem[];
