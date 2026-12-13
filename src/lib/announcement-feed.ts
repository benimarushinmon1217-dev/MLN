import type { BulletinEntry } from "../types/content";
import { publishedBulletins, validDate } from "./publication";

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (symbol) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[symbol] ?? symbol);
}

export function announcementFeed(entries: BulletinEntry[], siteUrl: URL, siteName: string, now: Date) {
  const day = now.toISOString().slice(0, 10);
  const released = publishedBulletins(entries, day).filter((entry) => !entry.seo?.noIndex && validDate(entry.publicationDate))
    .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate) || a.slug.localeCompare(b.slug));
  const feed = escapeXml(new URL("/feed.xml", siteUrl).href);
  const board = escapeXml(new URL("/bulletin/", siteUrl).href);
  const updated = released.length ? `${released[0].publicationDate}T00:00:00Z` : now.toISOString();
  const items = released.map((entry) => {
    const url = escapeXml(new URL(`/bulletin/${entry.slug}/`, siteUrl).href);
    return `<entry><id>${url}</id><title>${escapeXml(entry.title)}</title><link href="${url}" />` +
      `<published>${entry.publicationDate}T00:00:00Z</published><updated>${entry.publicationDate}T00:00:00Z</updated>` +
      `<summary>${escapeXml(entry.shortDescription)}</summary><category term="${escapeXml(entry.category)}" /></entry>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">\n` +
    `<id>${feed}</id><title>${escapeXml(siteName)} announcements</title><updated>${updated}</updated>` +
    `<author><name>${escapeXml(siteName)}</name></author><link href="${board}" /><link rel="self" href="${feed}" />\n` +
    `${items.join("\n")}\n</feed>\n`;
}
