import { getCmsSession } from "@/lib/cms/auth";
import { requestIsSameOrigin } from "@/lib/site-origin";
import { createAdminInquiryRetryHandler } from "@/lib/inquiries/admin-retry-handler";
import { isInquiryServiceConfigured, retryInquiryNotification } from "@/lib/inquiries/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const retryHandler = createAdminInquiryRetryHandler({
  getRole: async () => (await getCmsSession())?.role ?? null,
  isSameOrigin: requestIsSameOrigin,
  configured: isInquiryServiceConfigured,
  retry: retryInquiryNotification,
});

export async function POST(request: Request, context: RouteContext<"/api/admin/inquiries/[id]/retry">) {
  const { id } = await context.params;
  return retryHandler(request, id);
}
