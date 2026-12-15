export const resourceFilePattern = /^[a-z0-9][a-z0-9-]{0,100}\.(?:pdf|docx|xlsx|pptx|txt|jpg|jpeg|png|webp|zip)$/;

export function publishedProducts(products) {
  return products.filter((product) => !product.isPlaceholder && (product.publication ?? "published") === "published");
}

export function listedPublishedProducts(products) {
  return publishedProducts(products).filter((product) => product.showInListings !== false);
}

export function publishedServices(services) {
  return services.filter((service) => !service.isSample && (service.publication ?? "published") === "published");
}

export function publishedBulletins(entries, date = new Date().toISOString().slice(0, 10)) {
  return entries.filter((entry) => !entry.isDemo && (entry.publication ?? "published") === "published" &&
    entry.publicationDate <= date && (!entry.expiresOn || entry.expiresOn >= date));
}
