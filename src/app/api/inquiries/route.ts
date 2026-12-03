import { createInquiryHandler } from "@/lib/inquiries/handler";
import { consumeInquiryRateLimit, isInquiryServiceConfigured, submitInquiry } from "@/lib/inquiries/service";
import { getApprovedSiteOrigin } from "@/lib/site-origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = createInquiryHandler({
  configured: isInquiryServiceConfigured(),
  allowedOrigin: getApprovedSiteOrigin() ?? undefined,
  rateLimit: consumeInquiryRateLimit,
  submit: submitInquiry,
});
