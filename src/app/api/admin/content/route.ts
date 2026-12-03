import { createCmsContent, listCmsContent } from "@/lib/cms/content-api";
import { getCmsSession } from "@/lib/cms/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return listCmsContent(session.role);
}

export async function POST(request: Request) {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return createCmsContent(request, session.userId, session.role);
}
