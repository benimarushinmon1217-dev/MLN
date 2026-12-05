import { can, type CmsRole } from "../cms/permissions";
import { NotificationDeliveryUncertainError } from "./retry-state-machine";

const noStore = { "Cache-Control": "no-store" };
const inquiryIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type InquiryRetryResult = "sent" | "already_sent" | "processing" | "not_found";

export function createAdminInquiryRetryHandler(dependencies: {
  getRole: () => Promise<CmsRole | null>;
  isSameOrigin: (request: Request) => boolean;
  configured: () => boolean;
  retry: (inquiryId: string) => Promise<InquiryRetryResult>;
}) {
  return async function POST(request: Request, inquiryId: string): Promise<Response> {
    if (!dependencies.isSameOrigin(request)) {
      return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: noStore });
    }

    const role = await dependencies.getRole();
    if (!role) return Response.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
    if (!can(role, "inquiries:retry")) return Response.json({ error: "Forbidden" }, { status: 403, headers: noStore });
    if (!inquiryIdPattern.test(inquiryId)) return Response.json({ error: "Inquiry identifier is invalid." }, { status: 400, headers: noStore });
    if (!dependencies.configured()) return Response.json({ error: "Inquiry notification is not configured." }, { status: 503, headers: noStore });

    try {
      const result = await dependencies.retry(inquiryId);
      if (result === "not_found") return Response.json({ error: "Inquiry was not found." }, { status: 404, headers: noStore });
      if (result === "processing") return Response.json({ error: "The notification is already processing. Refresh and try again later." }, { status: 409, headers: noStore });
      return Response.json({ ok: true, alreadySent: result === "already_sent" }, { headers: noStore });
    } catch (error) {
      if (error instanceof NotificationDeliveryUncertainError) {
        return Response.json({ error: error.message }, { status: 503, headers: noStore });
      }
      return Response.json({ error: "The inquiry notification could not be retried." }, { status: 503, headers: noStore });
    }
  };
}
