export function isAllowedSupabaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return true;
    const localHost = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    return process.env.NODE_ENV !== "production" && url.protocol === "http:" && localHost && !url.username && !url.password;
  } catch { return false; }
}
