import { isAllowedSupabaseUrl } from "../supabase/url";

export type CmsSetupEnvironment = {
  MLN_PUBLIC_CMS_ENABLED?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
};

export function isCmsSetupComplete(env: CmsSetupEnvironment): boolean {
  return env.MLN_PUBLIC_CMS_ENABLED === "true"
    && isAllowedSupabaseUrl(env.NEXT_PUBLIC_SUPABASE_URL ?? "")
    && Boolean(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim())
    && Boolean(env.SUPABASE_SECRET_KEY?.trim());
}
