import approved from "./approved.json";
import type { AboutPageContent, ContactPageContent, HomePageContent, PageHeroContent, ProductPageContent, ServicesPageContent } from "@/types/content";

export const homepageContent = approved.homepage as HomePageContent;
export const aboutPageContent: AboutPageContent = approved.aboutPage;
export const productsPageContent = approved.productsPage as ProductPageContent;
export const servicesPageContent: ServicesPageContent = approved.servicesPage;
export const bulletinPageContent: PageHeroContent & { notice: string } = approved.bulletinPage;
export const contactPageContent: ContactPageContent = approved.contactPage;
