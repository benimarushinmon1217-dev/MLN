import { announcementFeed } from "@/lib/announcement-feed";
import { getSiteContentSettings } from "@/lib/atlas-content";
import { getPublicContentSource } from "@/lib/content-source";
import { getPublicSiteUrl } from "@/lib/metadata";

export const dynamic = "force-static";

export function GET() {
  const siteUrl = getPublicSiteUrl() ?? new URL("https://example.invalid");
  const entries = getPublicContentSource().getBulletins();
  return new Response(announcementFeed(entries, siteUrl, getSiteContentSettings().siteName, new Date()), {
    headers: { "Content-Type": "application/atom+xml; charset=utf-8" },
  });
}
