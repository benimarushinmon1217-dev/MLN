import type { BulletinEntry, Product, Service } from "../types/content";

export const resourceFilePattern: RegExp;
export function publishedProducts(products: Product[]): Product[];
export function listedPublishedProducts(products: Product[]): Product[];
export function publishedServices(services: Service[]): Service[];
export function publishedBulletins(entries: BulletinEntry[], date?: string): BulletinEntry[];
