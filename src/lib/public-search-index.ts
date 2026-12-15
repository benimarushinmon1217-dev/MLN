import { getPublicContentSource, getPublicResources } from "./content-source";
import { listedPublishedProducts, publishedBulletins, publishedServices } from "./publication";
import { buildSearchIndex } from "./showroom-search";

export function getPublicSearchIndex() {
  const source = getPublicContentSource();
  const about = source.getAboutPage();
  const contact = source.getContactPage();
  return buildSearchIndex({
    products: listedPublishedProducts(source.getProducts()),
    services: publishedServices(source.getServices()),
    bulletins: publishedBulletins(source.getBulletins()),
    resources: getPublicResources(),
    company: [
      { title: about.overview.title, kind: "Company", href: "/about/", description: about.overview.description },
      { title: "Mission, vision and values", kind: "Company", href: "/about/#values-heading", description: about.purpose },
      { title: contact.hero.title, kind: "Company", href: "/contact/", description: contact.hero.description },
      ...(about.leadership.length ? [{ title: "Leadership", kind: "Company" as const, href: "/about/#leadership-heading", description: "Management team and roles." }] : []),
      ...(about.registration.length ? [{ title: "Corporate registration", kind: "Company" as const, href: "/about/#registration-heading", description: "Published company registration information." }] : []),
    ],
  });
}
