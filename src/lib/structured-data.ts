export function breadcrumbs(origin: URL, section: { name: string; path: string }, title: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: origin.href },
      { "@type": "ListItem", position: 2, name: section.name, item: new URL(section.path, origin).href },
      { "@type": "ListItem", position: 3, name: title },
    ],
  };
}
