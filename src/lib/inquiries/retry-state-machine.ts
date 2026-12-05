export type RetryableInquiry = {
  id: string;
  notification_status: "pending" | "sending" | "sent" | "failed";
};

export type InquiryRetryResult = "sent" | "already_sent" | "processing" | "not_found";

export async function retryNotification<T extends RetryableInquiry>(
  inquiryId: string,
  dependencies: {
    load: (id: string) => Promise<T | null>;
    claim: (id: string, staleBefore: string, attemptedAt: string) => Promise<boolean>;
    getStatus: (id: string) => Promise<RetryableInquiry["notification_status"] | null>;
    send: (inquiry: T) => Promise<void>;
    now?: () => Date;
  },
): Promise<InquiryRetryResult> {
  const inquiry = await dependencies.load(inquiryId);
  if (!inquiry) return "not_found";
  if (inquiry.notification_status === "sent") return "already_sent";

  const now = dependencies.now?.() ?? new Date();
  const attemptedAt = now.toISOString();
  const staleBefore = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
  if (!await dependencies.claim(inquiry.id, staleBefore, attemptedAt)) {
    return await dependencies.getStatus(inquiry.id) === "sent" ? "already_sent" : "processing";
  }

  await dependencies.send(inquiry);
  return "sent";
}
