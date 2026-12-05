export type CmsAuthCodeExchangeClient = {
  auth: {
    exchangeCodeForSession(code: string): Promise<{ error: unknown | null }>;
  };
};

export type CmsAuthCallbackState = "failed" | "unavailable";

export function createCmsAuthCallbackDestination(siteOrigin: string, state?: CmsAuthCallbackState): URL {
  const origin = new URL(siteOrigin);
  if (origin.username || origin.password || origin.origin !== siteOrigin.replace(/\/$/, "")) {
    throw new Error("CMS auth callback origin must be a bare origin.");
  }
  const destination = new URL("/admin", origin.origin);
  if (state) destination.searchParams.set("auth", state);
  return destination;
}

export async function exchangeCmsAuthCode(client: CmsAuthCodeExchangeClient, code: string): Promise<boolean> {
  const { error } = await client.auth.exchangeCodeForSession(code);
  return error === null;
}
