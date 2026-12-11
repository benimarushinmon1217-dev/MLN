import { showroomHref } from "../src/lib/showroom-href";
import assert from "node:assert/strict";
import test from "node:test";
import { bulletins } from "../src/content/bulletins";
import { companyIntroduction } from "../src/content/company";
import {
  aboutPageContent,
  bulletinPageContent,
  contactPageContent,
  homepageContent,
  productsPageContent,
  servicesPageContent,
} from "../src/content/pages";
import { products } from "../src/content/products";
import { services } from "../src/content/services";
import { siteNavigation } from "../src/content/navigation";

const testContentSource = {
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

test("Content source provides all required content sections", () => {
  const source = testContentSource;

  const homepage = source.getHomepage();
  assert.ok(homepage.hero);
  assert.ok(homepage.audiences);
  assert.ok(homepage.products);
  assert.ok(homepage.services);
  assert.ok(homepage.bulletin);
  assert.ok(homepage.finalCta);

  const company = source.getCompanyIntroduction();
  assert.ok(company.title);
  assert.ok(company.description);

  const about = source.getAboutPage();
  assert.ok(about.hero);
  assert.ok(about.overview);
  assert.ok(about.mission);
  assert.ok(about.vision);
  assert.ok(Array.isArray(about.values));
  assert.ok(about.values.length > 0);

  const productsPage = source.getProductsPage();
  assert.ok(productsPage.hero);
  assert.ok(productsPage.notice);
  assert.ok(productsPage.cta);

  const productsList = source.getProducts();
  assert.ok(Array.isArray(productsList));
  assert.ok(productsList.length > 0);

  const servicesPage = source.getServicesPage();
  assert.ok(servicesPage.hero);
  assert.ok(servicesPage.notice);
  assert.ok(servicesPage.cta);

  const servicesList = source.getServices();
  assert.ok(Array.isArray(servicesList));
  assert.ok(servicesList.length > 0);

  const bulletinPage = source.getBulletinPage();
  assert.ok(bulletinPage.title);
  assert.ok(bulletinPage.notice);

  const bulletinsList = source.getBulletins();
  assert.ok(Array.isArray(bulletinsList));
  assert.ok(bulletinsList.length > 0);

  const contact = source.getContactPage();
  assert.ok(contact.hero);
  assert.ok(contact.information);
  assert.ok(contact.facebook);
  assert.ok(contact.facebook.url);

  const navigation = source.getNavigation();
  assert.ok(Array.isArray(navigation));
  assert.ok(navigation.length > 0);
});

test("Products have required fields and valid slugs", () => {
  const productsList = testContentSource.getProducts();

  for (const product of productsList) {
    assert.ok(product.name, "Product has name");
    assert.ok(product.slug, "Product has slug");
    assert.ok(product.shortDescription, "Product has shortDescription");
    assert.ok(product.category, "Product has category");
    assert.ok(typeof product.isPlaceholder === "boolean", "Product has isPlaceholder boolean");
    assert.match(product.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, "Product slug is valid");
  }
});

test("Services have required fields", () => {
  const servicesList = testContentSource.getServices();

  for (const service of servicesList) {
    assert.ok(service.name, "Service has name");
    assert.ok(service.shortDescription, "Service has shortDescription");
    assert.ok(service.iconLabel, "Service has iconLabel");
  }
});

test("Bulletins have required fields and valid slugs", () => {
  const bulletinsList = testContentSource.getBulletins();

  for (const bulletin of bulletinsList) {
    assert.ok(bulletin.title, "Bulletin has title");
    assert.ok(bulletin.slug, "Bulletin has slug");
    assert.ok(bulletin.category, "Bulletin has category");
    assert.ok(bulletin.publicationDate, "Bulletin has publicationDate");
    assert.ok(bulletin.shortDescription, "Bulletin has shortDescription");
    assert.ok(typeof bulletin.featured === "boolean", "Bulletin has featured boolean");
    assert.ok(typeof bulletin.isDemo === "boolean", "Bulletin has isDemo boolean");
    assert.match(bulletin.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, "Bulletin slug is valid");
  }
});

test("Contact page has Facebook URL", () => {
  const contact = testContentSource.getContactPage();
  assert.ok(contact.facebook.url);
  assert.match(contact.facebook.url, /^https:\/\//);
});

test("Navigation items have label and href", () => {
  const navigation = testContentSource.getNavigation();

  for (const item of navigation) {
    assert.ok(item.label, "Navigation item has label");
    assert.ok(item.href, "Navigation item has href");
  }
});

test("No admin routes in public navigation", () => {
  const navigation = testContentSource.getNavigation();

  for (const item of navigation) {
    assert.ok(!item.href.startsWith("/admin"), "No admin routes in public navigation");
    assert.ok(!item.href.startsWith("/api/"), "No API routes in public navigation");
  }
});
test("showroom links target directory indexes and preserve fragments and external URLs", () => {
  assert.equal(showroomHref("/products/voltshield"), "/products/voltshield/");
  assert.equal(showroomHref("/about?ref=home#company"), "/about/?ref=home#company");
  assert.equal(showroomHref("/contact/"), "/contact/");
  assert.equal(showroomHref("/"), "/");
  assert.equal(showroomHref("#main-content"), "#main-content");
  assert.equal(showroomHref("https://example.com/path"), "https://example.com/path");
});
