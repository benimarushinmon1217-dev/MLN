export type ContentImage = {
  src: string;
  alt: string;
};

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

export type HomePageContent = {
  hero: PageHeroContent & {
    tagline: string;
    note: string;
    actions: [ActionContent, ActionContent];
  };
  audiences: SectionContent & {
    paths: Array<{
      title: string;
      audience: string;
      description: string;
      action: ActionContent;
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
  certificate: ContentImage;
  cta: ListingPageContent["cta"];
};

export type ContactPageContent = {
  hero: PageHeroContent;
  information: {
    label: string;
    title: string;
    description: string;
    unavailableValue: string;
    fields: Array<{ label: string; value: string }>;
  };
  form: {
    label: string;
    title: string;
  };
};

export type SiteNavigationItem = ContentLink;

export type Product = {
  name: string;
  slug: string;
  shortDescription: string;
  category: string;
  image: ContentImage | null;
  isPlaceholder: boolean;
  cta?: ContentLink;
};

export type Service = {
  name: string;
  shortDescription: string;
  iconLabel: string;
  isSample?: boolean;
};

export type BulletinCategory =
  | "Announcement"
  | "Event"
  | "Promotion"
  | "Company News"
  | "Accomplishment"
  | "Product Launch"
  | "Service Update"
  | "Other";

export type BulletinEntry = {
  title: string;
  slug: string;
  category: BulletinCategory;
  publicationDate: string;
  shortDescription: string;
  image: ContentImage | null;
  featured: boolean;
  isDemo: boolean;
  cta?: ContentLink;
};

export interface PublicContentSource {
  getHomepage(): Promise<HomePageContent>;
  getCompanyIntroduction(): Promise<{
    statusLabel: string;
    title: string;
    description: string;
    detail: string;
  }>;
  getAboutPage(): Promise<AboutPageContent>;
  getProductsPage(): Promise<ListingPageContent>;
  getProducts(): Promise<Product[]>;
  getServicesPage(): Promise<ListingPageContent>;
  getServices(): Promise<Service[]>;
  getBulletinPage(): Promise<PageHeroContent & { notice: string }>;
  getBulletins(): Promise<BulletinEntry[]>;
  getContactPage(): Promise<ContactPageContent>;
  getNavigation(): Promise<readonly SiteNavigationItem[]>;
}
