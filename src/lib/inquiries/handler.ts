import { parseInquiryInput } from "./validation";
import { NotificationDeliveryUncertainError } from "./errors";
import { isIP } from "node:net";

const noStore = { "Cache-Control": "no-store" };

export type InquiryServiceResult = "created" | "already_received" | "notification_pending";

export function createInquiryHandler(dependencies: {
  configured: boolean;
  allowedOrigin?: string;
  rateLimit: (address: string) => Promise<boolean>;
  submit: (input: NonNullable<ReturnType<typeof parseInquiryInput>["data"]>, address: string) => Promise<InquiryServiceResult>;
}) {
  return async function POST(request: Request): Promise<Response> {
    if (!dependencies.configured) {
      return Response.json({ error: "Inquiry service is not configured." }, { status: 503, headers: noStore });
    }

    const origin = request.headers.get("origin");
    const expectedOrigin = dependencies.allowedOrigin ?? (process.env.NODE_ENV !== "production" ? new URL(request.url).origin : null);
    if (!origin || !expectedOrigin || origin !== expectedOrigin) {
      return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: noStore });
    }

    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return Response.json({ error: "Request body must use JSON." }, { status: 415, headers: noStore });
    }

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 16_384) {
      return Response.json({ error: "Request is too large." }, { status: 413, headers: noStore });
    }

    const body = await readBoundedBody(request, 16_384);
    if (body === null) return Response.json({ error: "Request is too large or could not be read." }, { status: 413, headers: noStore });
    let raw: unknown;
    try { raw = JSON.parse(body); } catch {
      return Response.json({ error: "Request body must be valid JSON." }, { status: 400, headers: noStore });
    }

    const { data, errors } = parseInquiryInput(raw);
    if (!data) {
      return Response.json({ error: "Check the highlighted fields and try again.", fields: errors }, { status: 400, headers: noStore });
    }

    // Quietly accept the decoy field so automated form fillers do not learn the honeypot rule.
    if (data.website.trim()) return Response.json({ ok: true }, { status: 202, headers: noStore });

    const address = getTrustedClientAddress(request.headers, process.env.NODE_ENV !== "production");
    if (!address) {
      return Response.json({ error: "Inquiry service is temporarily unavailable." }, { status: 503, headers: noStore });
    }

    try {
      if (!(await dependencies.rateLimit(address))) {
        return Response.json(
          { error: "Too many attempts. Please wait before sending another inquiry." },
          { status: 429, headers: { ...noStore, "Retry-After": "900" } },
        );
      }

      const result = await dependencies.submit(data, address);
      if (result === "notification_pending") return Response.json({ error: "Your inquiry is saved, but its email notification is still processing. Please try again in a few minutes." }, { status: 503, headers: noStore });
      return Response.json({ ok: true }, { status: 201, headers: noStore });
    } catch (error) {
      if (error instanceof NotificationDeliveryUncertainError) {
        return Response.json({ error: "Your inquiry has been saved, but its email notification could not be confirmed. Please do not submit it again." }, { status: 503, headers: noStore });
      }
      return Response.json({ error: "We couldn't complete your inquiry. Please try again later." }, { status: 503, headers: noStore });
    }
  };
}

async function readBoundedBody(request: Request, maxBytes: number): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const body = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    return new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch { return null; }
}

export function getTrustedClientAddress(headers: Headers, allowDevelopmentFallback: boolean): string | null {
  // Vercel overwrites x-forwarded-for and documents x-real-ip as its identical single-client-IP value.
  // Do not fall back to arbitrary forwarding headers supplied by a client.
  const value = headers.get("x-real-ip")?.trim();
  if (!value) return allowDevelopmentFallback ? "127.0.0.1" : null;
  if (value.length > 64 || /[,\s]/.test(value) || isIP(value) === 0) return null;
  return value;
}
