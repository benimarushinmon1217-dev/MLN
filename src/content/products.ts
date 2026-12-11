import type { Product } from "@/types/content";

export const products: Product[] = [
  {
    name: "VoltShield capacitor-based products",
    slug: "electric-current-correctors",
    shortDescription:
      "VoltShield devices are supplied in 30 µF, 60 µF, and 120 µF variants, subject to product specifications and appropriate application.",
    category: "Capacitor-based products",
    image: { src: "/images/voltshield-products.webp", alt: "VoltShield devices shown in three package sizes" },
    isPlaceholder: false,
    cta: {
      label: "View product information",
      href: "/products/electric-current-correctors",
    },
  },
  {
    name: "Capacitor banks and power factor correction equipment",
    slug: "capacitor-banks-power-factor-correction",
    shortDescription:
      "Modern Life Network supplies capacitor banks and power factor correction equipment. Selection depends on measured demand, operating conditions, and system design.",
    category: "Power-management equipment",
    image: {
      src: "/images/power-management-concept.webp",
      alt: "Conceptual visualization of blue energy pathways between commercial buildings; not a product specification or installation.",
    },
    isPlaceholder: false,
    cta: {
      label: "View product information",
      href: "/products/capacitor-banks-power-factor-correction",
    },
  },
];
