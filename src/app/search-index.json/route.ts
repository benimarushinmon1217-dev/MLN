import { getPublicSearchIndex } from "@/lib/public-search-index";

export const dynamic = "force-static";

export function GET() {
  return Response.json({ schemaVersion: 1, entries: getPublicSearchIndex() });
}
