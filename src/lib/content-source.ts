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
    return products;
  },
  async getServicesPage() {
    return servicesPageContent;
  },
  async getServices() {
    return services;
  },
  async getBulletinPage() {
    return bulletinPageContent;
  },
  async getBulletins() {
    return bulletins;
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
