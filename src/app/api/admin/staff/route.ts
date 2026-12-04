import { can, isCmsRole } from "@/lib/cms/permissions";
import { getCmsSession } from "@/lib/cms/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getApprovedSiteOrigin, getCmsAuthRedirectOrigin, requestIsSameOrigin } from "@/lib/site-origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  if (!can(session.role, "roles:manage")) return Response.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const client = createSupabaseAdminClient();
  if (!client) return Response.json({ error: "Staff administration is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const { data, error } = await client.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return Response.json({ error: "Staff accounts could not be loaded." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const staff = data.users.filter((user) => isCmsRole(user.app_metadata?.cms_role)).map((user) => ({ id: user.id, email: user.email, role: user.app_metadata.cms_role, createdAt: user.created_at }));
  return Response.json({ staff }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  if (!can(session.role, "roles:manage")) return Response.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!requestIsSameOrigin(request)) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  let input: { email?: unknown; role?: unknown };
  try { input = await request.json() as typeof input; } catch { return Response.json({ error: "Provide valid JSON." }, { status: 400 }); }
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isCmsRole(input.role)) return Response.json({ error: "Enter a valid email and CMS role." }, { status: 400 });
  const client = createSupabaseAdminClient();
  if (!client) return Response.json({ error: "Staff administration is not configured." }, { status: 503 });
  const { data: list, error: listError } = await client.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) return Response.json({ error: "Staff account could not be found." }, { status: 503 });
  let user = list.users.find((candidate) => candidate.email?.toLowerCase() === email);
  if (!user) {
    const siteUrl = getCmsAuthRedirectOrigin() ?? getApprovedSiteOrigin();
    if (!siteUrl) return Response.json({ error: "Set the public MLN website URL before inviting staff." }, { status: 503 });
    const { data: invitation, error: inviteError } = await client.auth.admin.inviteUserByEmail(email, { redirectTo: new URL("/api/admin/auth/callback", siteUrl).toString() });
    if (inviteError || !invitation.user) return Response.json({ error: "Staff invitation could not be sent. Check the MLN-owned Auth email settings." }, { status: 503 });
    user = invitation.user;
  }
  if (user.id === session.userId) return Response.json({ error: "You cannot change your own CMS role." }, { status: 400 });
  const oldRole = isCmsRole(user.app_metadata?.cms_role) ? user.app_metadata.cms_role : null;
  if (oldRole === "super_admin" && input.role !== "super_admin" && list.users.filter((candidate) => candidate.app_metadata?.cms_role === "super_admin").length <= 1) {
    return Response.json({ error: "Assign another Super Administrator before changing the last one." }, { status: 409 });
  }
  const { data: updated, error: updateError } = await client.auth.admin.updateUserById(user.id, { app_metadata: { ...user.app_metadata, cms_role: input.role } });
  if (updateError || !updated.user) return Response.json({ error: "The CMS role could not be updated." }, { status: 503 });
  const { error: auditError } = await client.from("cms_audit_events").insert({ actor_id: session.userId, action: "role_change", target_type: "role", target_id: user.id, before_data: { role: oldRole }, after_data: { role: input.role } });
  if (auditError) return Response.json({ error: "The role was changed, but its audit event could not be recorded. Contact the system manager." }, { status: 503 });
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
