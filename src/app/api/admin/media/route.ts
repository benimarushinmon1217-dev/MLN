import { getCmsSession } from "@/lib/cms/auth";
import { uploadCmsMedia } from "@/lib/cms/media-upload";
import { listCmsMedia } from "@/lib/cms/media-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return listCmsMedia(session.role);
}

export async function POST(request: Request) {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return uploadCmsMedia(request, session.userId, session.role);
}
