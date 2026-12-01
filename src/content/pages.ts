import type {
  AboutPageContent,
  ContactPageContent,
  HomePageContent,
  ListingPageContent,
  PageHeroContent,
} from "@/types/content";

export const homepageContent: HomePageContent = {
  hero: {
    eyebrow: "Modern Life Network Incorporated",
    tagline: "We make LIFE easier",
    title: "A public information home for MLN",
    description:
      "Explore public information about Modern Life Network. Company, product, and service details will be added here when official content is available.",
    placeholderNote: "Introductory copy is a placeholder pending MLN-approved content.",
    actions: [
      { label: "Explore Our Products", href: "#products" },
      { label: "Learn About MLN", href: "#about" },
    ],
  },
  products: {
    eyebrow: "Products",
    title: "Products from MLN",
    description:
      "Product information will be published here as official details and approved materials become available.",
    viewAll: { label: "View All Products", href: "/products" },
  },
  services: {
    eyebrow: "Services",
    title: "Services information",
    description:
      "The official service list has not yet been provided. The sample entries below are placeholders, not published service claims.",
    viewAll: { label: "View All Services", href: "/services" },
  },
  bulletin: {
    eyebrow: "Public Bulletin Board",
    title: "Updates from MLN",
    description:
      "This preview demonstrates how public updates may appear. Every entry is sample content, not a real MLN announcement or event.",
    viewAll: { label: "View All Updates", href: "/bulletin" },
  },
  finalCta: {
    eyebrow: "Modern Life Network Incorporated",
    title: "Looking for more information?",
    description:
      "Public contact details and approved company information will be added when they are available.",
    actions: [
      { label: "Contact Us", href: "#contact" },
      { label: "Explore Products", href: "#products" },
    ],
  },
};

export const aboutPageContent: AboutPageContent = {
  hero: {
    eyebrow: "About MLN",
    title: "About Us",
    description:
      "Learn about Modern Life Network Incorporated. This page will be completed with company-approved information.",
  },
  overview: {
    label: "Company overview · Placeholder",
    title: "Modern Life Network Incorporated",
    description:
      "An official company overview has not yet been supplied. No company background, leadership, or business claims are presented as verified information here.",
  },
  pendingSections: [
    {
      label: "Official content pending",
      title: "Company history",
      description:
        "MLN has not yet supplied approved company history or founding information for publication.",
    },
    {
      label: "Official content pending",
      title: "Mission",
      description: "An official mission statement has not yet been provided by MLN.",
    },
    {
      label: "Official content pending",
      title: "Vision",
      description: "An official vision statement has not yet been provided by MLN.",
    },
    {
      label: "Official content pending",
      title: "Core values",
      description: "Official company values have not yet been provided by MLN.",
    },
  ],
  imagePlaceholder: {
    accessibleLabel: "Company image placeholder; no approved MLN image has been supplied",
    text: "Company image placeholder — approved imagery pending",
  },
  cta: {
    eyebrow: "We make LIFE easier",
    title: "Connect with Modern Life Network",
    description: "Public contact information will be added when confirmed by MLN.",
    action: { label: "Contact Us", href: "/contact" },
  },
};

export const productsPageContent: ListingPageContent = {
  hero: {
    eyebrow: "Modern Life Network",
    title: "Products",
    description:
      "Explore product information from Modern Life Network Incorporated. Descriptions and technical details will be published after official approval.",
  },
  notice:
    "Product entries currently contain placeholders only. No specifications, prices, certifications, warranty terms, or performance claims have been supplied.",
  cta: {
    eyebrow: "Product inquiries",
    title: "Need more information?",
    description: "Contact details and approved product information are pending.",
    action: { label: "Contact Us", href: "/contact" },
  },
};

export const servicesPageContent: ListingPageContent = {
  hero: {
    eyebrow: "Modern Life Network",
    title: "Services",
    description:
      "This page will present services offered by Modern Life Network Incorporated after the official service information is confirmed.",
  },
  notice:
    "All entries below are samples for layout demonstration only, not statements of actual MLN services. No prices, guarantees, certifications, or service claims are made.",
  cta: {
    eyebrow: "Official service information pending",
    title: "Questions for MLN?",
    description: "Approved service details and contact information have not yet been provided.",
    action: { label: "Contact Us", href: "/contact" },
  },
};

export const bulletinPageContent: PageHeroContent & { notice: string } = {
  eyebrow: "Modern Life Network",
  title: "Public Bulletin Board",
  description:
    "The public Bulletin Board is intended to share company announcements, events, promotions, news, launches, and service updates.",
  notice:
    "DEMO CONTENT ONLY. These sample entries are not real MLN announcements, events, promotions, accomplishments, or company news.",
};

export const contactPageContent: ContactPageContent = {
  hero: {
    eyebrow: "Modern Life Network",
    title: "Contact Us",
    description:
      "Contact information for Modern Life Network Incorporated will be published when official details are confirmed.",
  },
  information: {
    label: "Official contact details pending",
    title: "Contact information",
    description: "MLN has not yet supplied public contact information for this page.",
    unavailableValue: "Not supplied",
    fields: ["Phone", "Email", "Office address", "Business hours"],
  },
  form: {
    label: "Inquiry form demonstration",
    title: "Send an inquiry",
  },
};
