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
  getHomepage() {
    return homepageContent;
  },
  getCompanyIntroduction() {
    return companyIntroduction;
  },
  getAboutPage() {
    return aboutPageContent;
  },
  getProductsPage() {
    return productsPageContent;
  },
  getProducts() {
    return products;
  },
  getServicesPage() {
    return servicesPageContent;
  },
  getServices() {
    return services;
  },
  getBulletinPage() {
    return bulletinPageContent;
  },
  getBulletins() {
    return bulletins;
  },
  getContactPage() {
    return contactPageContent;
  },
  getNavigation() {
    return siteNavigation;
  },
};

export function getPublicContentSource(): PublicContentSource {
  return localContentSource;
}