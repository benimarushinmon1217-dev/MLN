import type { BulletinEntry } from "@/types/content";

export const bulletins: BulletinEntry[] = [
  {
    title: "Modern Life Network Incorporated Announces VoltShield Product Line",
    slug: "mln-announces-voltshield-product-line",
    category: "New product launch",
    publicationDate: "2026-09-25",
    shortDescription:
      "Modern Life Network Incorporated introduces the VoltShield capacitor-based product line in 30 µF, 60 µF, and 120 µF variants for power factor correction applications.",
    image: null,
    featured: true,
    isDemo: true,
    body: "Modern Life Network Incorporated is pleased to announce the availability of the VoltShield capacitor-based product line. These devices are supplied in 30 µF, 60 µF, and 120 µF variants, subject to product specifications and appropriate application.\n\nThe VoltShield line represents MLN's commitment to providing accessible, reliable electrical power-management solutions for residential, commercial, and selected industrial applications.\n\nFor product specifications and application guidance, connect with MLN through our Facebook page or visit our corporate office in Lipa City, Batangas.",
  },
  {
    title: "SEC Certificate of Incorporation Received",
    slug: "sec-certificate-received",
    category: "Company news",
    publicationDate: "2026-09-25",
    shortDescription:
      "Modern Life Network Incorporated has received its Certificate of Incorporation from the Securities and Exchange Commission, Philippines.",
    image: { src: "/images/sec-certificate.jpg", alt: "SEC Certificate of Incorporation" },
    featured: false,
    isDemo: true,
    body: "On September 25, 2026, Modern Life Network Incorporated received its Certificate of Incorporation (SEC Company Registration Number: 2026090269590-03) from the Securities and Exchange Commission, Philippines.\n\nThis establishes the corporation's legal existence as a Stock Corporation under the Revised Corporation Code of the Philippines (Republic Act No. 11232).\n\nIncorporation alone does not constitute product certification, an electrical installation license, or authorization for activities requiring separate permits.",
  },
  {
    title: "Corporate Office Established in Lipa City, Batangas",
    slug: "corporate-office-established",
    category: "Announcement",
    publicationDate: "2026-10-01",
    shortDescription:
      "Modern Life Network Incorporated has established its corporate office at 2nd Floor, K Point, Pilahan, Sabang, Lipa City, Batangas, Philippines.",
    image: { src: "/images/office-location.webp", alt: "MLN corporate office location" },
    featured: false,
    isDemo: true,
    body: "Modern Life Network Incorporated has established its corporate office at 2nd Floor, K Point, Pilahan, Sabang, Lipa City, Batangas, Philippines.\n\nThe office serves as the primary location for product inquiries, business partnerships, customer assistance, and coordination of electrical assessment and installation services.\n\nVisit us or connect through our Facebook page for more information.",
  },
];