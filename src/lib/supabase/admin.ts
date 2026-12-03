import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isAllowedSupabaseUrl } from "./url";

let client: SupabaseClient | null = null;

export function createSupabaseAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key || !isAllowedSupabaseUrl(url)) return null;
  if (!client) client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return client;
}
