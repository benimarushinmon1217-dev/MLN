import { getCmsSession } from "@/lib/cms/auth";
import { deleteCmsContent, updateCmsContent } from "@/lib/cms/content-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Content was not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return updateCmsContent(request, session.userId, session.role, id);
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Content was not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return deleteCmsContent(request, session.role, id);
}
