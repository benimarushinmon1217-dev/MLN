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
    title: "A clearer next step for your electrical needs",
    description:
      "Explore capacitor-based products, power factor correction equipment, and related support from Modern Life Network Incorporated.",
    note: "For households, businesses, electrical contractors, and facilities seeking practical power-management information.",
    actions: [
      { label: "Find Your Starting Point", href: "#audiences" },
      { label: "Explore Products", href: "#products" },
    ],
  },
  audiences: {
    eyebrow: "Start with your context",
    title: "What brings you to MLN?",
    description:
      "Modern Life Network serves households, commercial establishments, business owners, electrical contractors, and industrial facilities. Choose the path closest to your needs.",
    paths: [
      {
        audience: "For homes and property owners",
        title: "Explore products for residential applications",
        description:
          "See the VoltShield variants and learn what information helps identify an appropriate application.",
        action: { label: "Explore VoltShield", href: "/products/electric-current-correctors" },
      },
      {
        audience: "For businesses and commercial sites",
        title: "Understand your power-management options",
        description:
          "Review power factor correction equipment and the site information considered during an initial load evaluation.",
        action: { label: "View services", href: "/services" },
      },
      {
        audience: "For contractors and facility teams",
        title: "Find product and technical support details",
        description:
          "Explore product supply, technical presentations, installation coordination, and after-sales assistance.",
        action: { label: "Talk to MLN", href: "/contact" },
      },
    ],
  },
  products: {
    eyebrow: "Products",
    title: "Products from MLN",
    description:
      "Explore VoltShield capacitor-based devices and power factor correction equipment supplied by Modern Life Network Incorporated.",
    viewAll: { label: "View All Products", href: "/products" },
  },
  services: {
    eyebrow: "Services",
    title: "Services and technical support",
    description:
      "From product guidance and load evaluation to installation coordination and technical support, explore the services described in the company profile.",
    viewAll: { label: "View All Services", href: "/services" },
  },
  bulletin: {
    eyebrow: "Public Bulletin Board",
    title: "Updates from MLN",
    description:
      "Company announcements, events, promotions, news, launches, and service updates will appear here when approved for publication.",
    viewAll: { label: "View All Updates", href: "/bulletin" },
  },
  finalCta: {
    eyebrow: "Modern Life Network Incorporated",
    title: "Looking for more information?",
    description:
      "Connect with Modern Life Network Incorporated through our Facebook page or visit the corporate office in Lipa City, Batangas.",
    actions: [
      { label: "Connect on Facebook", href: "https://www.facebook.com/profile.php?id=61597046522839" },
      { label: "Explore Products", href: "#products" },
    ],
  },
};

export const aboutPageContent: AboutPageContent = {
  hero: {
    eyebrow: "About MLN",
    title: "About Us",
    description:
      "Learn about Modern Life Network Incorporated, its purpose, values, products, leadership, and corporate registration.",
  },
  overview: {
    label: "Who we are",
    title: "Modern Life Network Incorporated",
    description:
      "Modern Life Network Incorporated is a Philippine business engaged in the supply, marketing, and distribution of electrical power-management products and related solutions. The company focuses on capacitor banks, power factor correction equipment, and associated electrical components for appropriate residential, commercial, and industrial applications.",
  },
  purpose:
    "Guided by “We make LIFE easier,” the company seeks to connect customers with appropriate electrical technologies, clear product information, and dependable service.",
  mission:
    "To provide customers across the Philippines with accessible, reliable, and practical electrical power-management solutions through the responsible supply and distribution of capacitor banks, power factor correction equipment, and related technologies. The company is committed to product quality, informed customer guidance, professional technical support, and long-term relationships.",
  vision:
    "To become a trusted Philippine provider of innovative electrical power-quality and power factor correction solutions, recognized for customer service, technical competence, ethical business practices, and meaningful contributions to more efficient and dependable electrical operations.",
  values: [
    { title: "Integrity and transparency", description: "Conduct business honestly, communicate product capabilities responsibly, and build relationships based on trust and accountability." },
    { title: "Quality and reliability", description: "Prioritize dependable electrical products, sound technical practices, and consistent service." },
    { title: "Customer commitment", description: "Listen to customer needs and provide practical product information, responsive assistance, and appropriate after-sales support." },
    { title: "Safety and responsibility", description: "Promote safe electrical practices, proper equipment selection, qualified installation, and compliance with applicable standards." },
    { title: "Innovation and continuous improvement", description: "Embrace useful technologies, strengthen product knowledge, and continually improve solutions, systems, and services." },
    { title: "Teamwork and professionalism", description: "Value collaboration among employees, distributors, installers, and technical partners, with respect and professionalism." },
    { title: "Sustainability and efficiency", description: "Encourage responsible energy management and informed use of power-factor correction where technically appropriate." },
  ],
  leadership: [
    { name: "Vanni G. Baita", position: "Chief Executive Officer", image: { src: "/images/vanni-g-baita.jpg", alt: "Vanni G. Baita, Chief Executive Officer" } },
    { name: "Jhonna Manimtim", position: "Chief Operating Officer", image: { src: "/images/jhonna-manimtim.png", alt: "Jhonna Manimtim, Chief Operating Officer" } },
    { name: "Leomar Briones", position: "Executive Vice President", image: { src: "/images/leomar-briones.png", alt: "Leomar Briones, Executive Vice President" } },
  ],
  registration: [
    { label: "Registered corporate name", value: "Modern Life Network Incorporated" },
    { label: "SEC company registration number", value: "2026090269590-03" },
    { label: "Date of incorporation", value: "September 25, 2026" },
    { label: "Registration authority", value: "Securities and Exchange Commission, Philippines" },
    { label: "Corporate classification", value: "Stock Corporation" },
    { label: "Governing law", value: "Revised Corporation Code of the Philippines (Republic Act No. 11232)" },
  ],
  certificate: { src: "/images/sec-certificate.jpg", alt: "SEC Certificate of Incorporation for Modern Life Network Incorporated" },
  cta: {
    eyebrow: "We make LIFE easier",
    title: "Connect with Modern Life Network",
    description: "For product inquiries, business partnerships, customer assistance, and coordination of electrical assessment and installation services, visit the corporate office or connect on Facebook.",
    action: { label: "Contact Us", href: "/contact" },
  },
};

export const productsPageContent: ListingPageContent = {
  hero: {
    eyebrow: "Modern Life Network",
    title: "Products",
    description:
      "Explore VoltShield capacitor-based devices and power factor correction equipment supplied by Modern Life Network Incorporated.",
  },
  notice:
    "VoltShield is available in the 30 µF, 60 µF, and 120 µF variants listed in the company profile. Other specifications, pricing, certifications, and warranty terms were not included in the supplied materials.",
  cta: {
    eyebrow: "Product inquiries",
    title: "Need more information?",
    description: "Ask MLN about product specifications and applications for your site.",
    action: { label: "Contact Us", href: "/contact" },
  },
};

export const servicesPageContent: ListingPageContent = {
  hero: {
    eyebrow: "Modern Life Network",
    title: "Services",
    description:
      "Modern Life Network Incorporated provides product supply and related technical support for residential, commercial, and selected industrial applications.",
  },
  notice:
    "Power factor correction does not automatically reduce the real energy (kWh) used by every customer. Any savings or performance claims depend on the electrical system, utility billing method, and verified measurements.",
  cta: {
    eyebrow: "Product and service inquiries",
    title: "Discuss your site requirements",
    description: "Product selection depends on measured demand, operating conditions, and system design.",
    action: { label: "Contact Us", href: "/contact" },
  },
};

export const bulletinPageContent: PageHeroContent & { notice: string } = {
  eyebrow: "Modern Life Network",
  title: "Company updates",
  description:
    "The public Bulletin Board is intended to share company announcements, events, promotions, news, launches, and service updates.",
  notice:
    "The entries below are layout samples only; no actual public updates were supplied for publication.",
};

export const contactPageContent: ContactPageContent = {
  hero: {
    eyebrow: "Modern Life Network",
    title: "Contact Us",
    description:
      "Visit the Modern Life Network Incorporated corporate office for product inquiries, business partnerships, and customer assistance, or connect with us on Facebook.",
  },
  information: {
    label: "Corporate office",
    title: "Visit Modern Life Network",
    description: "The company profile lists this office for product inquiries, business partnerships, customer assistance, and service coordination.",
    unavailableValue: "Not supplied",
    fields: [
      { label: "Office address", value: "2nd Floor, K Point, Pilahan, Sabang, Lipa City, Batangas, Philippines" },
      { label: "Phone", value: "Not supplied" },
      { label: "Email", value: "Not supplied" },
      { label: "Business hours", value: "Not supplied" },
    ],
  },
  facebook: {
    label: "Connect with MLN",
    title: "Message us on Facebook",
    description: "Send a message through our official Facebook page for product inquiries, business partnerships, and customer assistance.",
    url: "https://www.facebook.com/profile.php?id=61597046522839",
  },
};