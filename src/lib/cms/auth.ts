import "server-only";

import { isCmsRole, type CmsRole } from "./permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CmsSession = { userId: string; email: string; role: CmsRole };

export async function getCmsSession(): Promise<CmsSession | null> {
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims) return null;
  const claims = data.claims;
  const role = (claims.app_metadata as { cms_role?: unknown } | undefined)?.cms_role;
  const userId = claims.sub;
  const email = claims.email;
  if (typeof userId !== "string" || typeof email !== "string" || !isCmsRole(role)) return null;
  return { userId, email, role };
}

export async function requireCmsSession(): Promise<CmsSession> {
  const session = await getCmsSession();
  if (!session) throw new Error("CMS authentication is not configured or the session is invalid.");
  return session;
}
