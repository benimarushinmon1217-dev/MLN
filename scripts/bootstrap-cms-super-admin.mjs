import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL;
const email = process.env.MLN_INITIAL_SUPER_ADMIN_EMAIL?.trim().toLowerCase();

let parsedSupabaseUrl;
try { parsedSupabaseUrl = new URL(supabaseUrl); } catch {}
const allowedProjectUrl = parsedSupabaseUrl?.protocol === "https:" || ((parsedSupabaseUrl?.protocol === "http:") && ["localhost", "127.0.0.1", "::1"].includes(parsedSupabaseUrl.hostname));
if (!allowedProjectUrl || !secretKey?.startsWith("sb_secret_") || !siteOrigin || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Set the MLN Supabase URL/secret, public website URL, and invited Super Administrator email in local environment variables first.");
  process.exit(1);
}
const redirect = new URL("/api/admin/auth/callback", siteOrigin);
if (!(redirect.protocol === "https:" || redirect.hostname === "localhost")) {
  console.error("The CMS callback URL must use HTTPS (localhost is allowed for development).");
  process.exit(1);
}

const admin = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const { data: listing, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listError) throw new Error("Could not inspect MLN CMS staff accounts.");
let user = listing.users.find((candidate) => candidate.email?.toLowerCase() === email);
if (!user) {
  const { data: invitation, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: redirect.toString() });
  if (error || !invitation.user) throw new Error("Could not invite the initial CMS administrator; verify MLN Auth email delivery and that the database migration is applied.");
  user = invitation.user;
}

const { data: updated, error: roleError } = await admin.auth.admin.updateUserById(user.id, {
  app_metadata: { ...user.app_metadata, cms_role: "super_admin" },
});
if (roleError || !updated.user) throw new Error("Could not assign the Super Administrator role.");
const { error: auditError } = await admin.from("cms_audit_events").insert({
  action: "role_change", target_type: "role", target_id: user.id,
  before_data: { role: user.app_metadata?.cms_role ?? null }, after_data: { role: "super_admin", bootstrap: true },
});
if (auditError) throw new Error("The role was assigned, but its initial audit event could not be recorded. Check the CMS migration and record the setup action manually.");
console.log("Initial MLN CMS Super Administrator configured. Have the administrator open the email invitation/sign-in link and sign in again to refresh role claims.");
