import { getCmsSession } from "@/lib/cms/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getCmsSession();
  const showAdminControls =
    session !== null &&
    ["super_admin", "administrator", "moderator"].includes(session.role);

  return Response.json(
    { showAdminControls },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
