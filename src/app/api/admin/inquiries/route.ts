import { can } from "@/lib/cms/permissions";
import { getCmsSession } from "@/lib/cms/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const session = await getCmsSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  if (!can(session.role, "inquiries:read")) return Response.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const client = createSupabaseAdminClient();
  if (!client) return Response.json({ error: "Inquiry storage is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const { data, error } = await client.from("customer_inquiries").select("id,name,email,contact_number,category,message,privacy_notice_version,submitted_at,expires_at,notification_status,notification_sent_at").order("submitted_at", { ascending: false }).limit(100);
  if (error) return Response.json({ error: "Inquiry records could not be loaded." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return Response.json({ inquiries: data }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
