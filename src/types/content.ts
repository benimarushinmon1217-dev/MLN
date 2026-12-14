import type { ShowroomPublication } from "../lib/publication";

export type ContentImage = {
  src: string;
  alt: string;
};

export type PublicationStatus = "draft" | "private" | "archived" | "published";

export type ProductSpecifications = {
  capacitance?: number;
  ratedVoltage?: number;
  frequency?: number;
  tolerance?: number;
  phase?: string;
  packCount?: number;
};

export type SeoContent = {
  title?: string;
  description?: string;
  image?: ContentImage;
  noIndex?: boolean;
};

export type SiteContentSettings = {
  siteName: string;
  defaultDescription: string;
  indexable?: boolean;
  socialImage?: ContentImage;
  pageSeo?: Record<string, SeoContent>;
  silva?: Partial<ShowroomPublication>;
};

export type ResourceContent = {
  id: string;
  slug: string;
  title: string;
  description: string;
  file: string;
  category?: string;
  publicationDate?: string;
  reviewDate?: string;
  order?: number;
  revision?: string;
  productIds?: string[];
  seo?: SeoContent;
};

export type ProductVariant = {
  id: string;
  name: string;
  specifications: ProductSpecifications;
  priceLabel?: string;
  flyerGuidance?: string;
};

export type GalleryImage = ContentImage & { caption?: string };

export type ContentLink = {
  label: string;
  href: string;
};

export type PageHeroContent = {
  eyebrow: string;
  title: string;
  description: string;
};

export type SectionContent = {
  eyebrow: string;
  title: string;
  description: string;
};

export type ActionContent = ContentLink;

export type ListingPageContent = {
  hero: PageHeroContent;
  notice: string;
  cta: {
    eyebrow: string;
    title: string;
    description: string;
    action: ActionContent;
  };
};

export type ProductPageContent = ListingPageContent & {
  priceTableProductId?: string;
  packageOptions?: Array<{ name: string; price: string; tier: "silver" | "gold" | "diamond"; label: string }>;
};

export type ServicesPageContent = ListingPageContent & {
  process?: Array<{ title: string; description: string }>;
};

export type HomePageContent = {
  hero: PageHeroContent & {
    titleAccent?: string;
    tagline: string;
    note: string;
    actions: [ActionContent, ActionContent];
    image?: ContentImage;
  };
  audiences: SectionContent & {
    paths: Array<{
      title: string;
      audience: string;
      description: string;
      action: ActionContent;
      image?: ContentImage;
    }>;
  };
  products: SectionContent & { viewAll: ActionContent };
  services: SectionContent & { viewAll: ActionContent };
  bulletin: SectionContent & { viewAll: ActionContent };
  finalCta: {
    eyebrow: string;
    title: string;
    description: string;
    actions: [ActionContent, ActionContent];
  };
  featuredProductIds?: string[];
  featuredServiceIds?: string[];
  featuredBulletinIds?: string[];
  visibility?: Partial<Record<"audiences" | "company" | "products" | "services" | "bulletin" | "finalCta", boolean>>;
};

export type AboutPageContent = {
  hero: PageHeroContent;
  overview: {
    label: string;
    title: string;
    description: string;
  };
  purpose: string;
  mission: string;
  vision: string;
  values: Array<{ title: string; description: string }>;
  leadership: Array<{ name: string; position: string; image: ContentImage }>;
  registration: Array<{ label: string; value: string }>;
  certificate?: ContentImage;
  cta: ListingPageContent["cta"];
  tagline?: string;
  video?: { src: string; poster: string; label: string };
  showLeadership?: boolean;
  showRegistration?: boolean;
  showCertificate?: boolean;
};

export type ContactPageContent = {
  hero: PageHeroContent;
  information: {
    label: string;
    title: string;
    description: string;
    unavailableValue: string;
    fields: Array<{ id?: string; label: string; value: string }>;
  };
  facebook: {
    label: string;
    title: string;
    description: string;
    url: string;
  };
  links?: ContentLink[];
  officeImage?: ContentImage;
};

export type SiteNavigationItem = ContentLink;

export type Product = {
  id?: string;
  order?: number;
  reviewDate?: string;
  name: string;
  slug: string;
  shortDescription: string;
  priceLabel?: string;
  category: string;
  categoryId: string;
  kind: "electrical" | "supplement";
  image: ContentImage | null;
  gallery?: GalleryImage[];
  variants?: ProductVariant[];
  variantLabel?: string;
  specifications?: ProductSpecifications;
  additionalSpecifications?: Array<{ label: string; value: string }>;
  applications?: string[];
  publication?: PublicationStatus;
  isPlaceholder: boolean;
  showInListings?: boolean;
  pinned?: boolean;
  spotlight?: boolean;
  body?: string;
  cta?: ContentLink;
  relatedProductIds?: string[];
  resourceIds?: string[];
  seo?: SeoContent;
};

export type Service = {
  id?: string;
  slug?: string;
  order?: number;
  reviewDate?: string;
  name: string;
  shortDescription: string;
  priceLabel?: string;
  iconLabel: string;
  isSample?: boolean;
  publication?: PublicationStatus;
  category?: string;
  image?: ContentImage | null;
  process?: Array<{ title: string; description: string }>;
};

export type BulletinCategory = string;

export type BulletinEntry = {
  id?: string;
  order?: number;
  reviewDate?: string;
  title: string;
  slug: string;
  category: BulletinCategory;
  publicationDate: string;
  expiresOn?: string;
  shortDescription: string;
  image: ContentImage | null;
  featured: boolean;
  isDemo: boolean;
  publication?: PublicationStatus;
  productIds?: string[];
  resourceIds?: string[];
  body?: string;
  bodyFormat?: "plain" | "markdown";
  cta?: ContentLink;
  seo?: SeoContent;
};

export interface PublicContentSource {
  getHomepage(): HomePageContent;
  getCompanyIntroduction(): {
    statusLabel: string;
    title: string;
    description: string;
    detail: string;
  };
  getAboutPage(): AboutPageContent;
  getProductsPage(): ProductPageContent;
  getProducts(): Product[];
  getServicesPage(): ServicesPageContent;
  getServices(): Service[];
  getBulletinPage(): PageHeroContent & { notice: string };
  getBulletins(): BulletinEntry[];
  getContactPage(): ContactPageContent;
  getNavigation(): readonly SiteNavigationItem[];
}
