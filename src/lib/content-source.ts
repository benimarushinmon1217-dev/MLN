import { bulletins } from "@/content/bulletins";
import { companyIntroduction } from "@/content/company";
import {
  aboutPageContent,
  bulletinPageContent,
  contactPageContent,
  homepageContent,
  productsPageContent,
  servicesPageContent,
} from "@/content/pages";
import { products } from "@/content/products";
import { services } from "@/content/services";
import { siteNavigation } from "@/content/navigation";
import type { PublicContentSource } from "@/types/content";
import { getPublicProducts, getPublicServices, getPublicBulletins } from "@/lib/public-cms";

const localContentSource: PublicContentSource = {
  async getHomepage() {
    return homepageContent;
  },
  async getCompanyIntroduction() {
    return companyIntroduction;
  },
  async getAboutPage() {
    return aboutPageContent;
  },
  async getProductsPage() {
    return productsPageContent;
  },
  async getProducts() {
    return getPublicProducts(products);
  },
  async getServicesPage() {
    return servicesPageContent;
  },
  async getServices() {
    return getPublicServices(services);
  },
  async getBulletinPage() {
    return bulletinPageContent;
  },
  async getBulletins() {
    return getPublicBulletins(bulletins);
  },
  async getContactPage() {
    return contactPageContent;
  },
  async getNavigation() {
    return siteNavigation;
  },
};

export function getPublicContentSource(): PublicContentSource {
  return localContentSource;
}
