import { randomUUID } from "node:crypto";
import { NotificationDeliveryUncertainError } from "./errors";

export { NotificationDeliveryUncertainError } from "./errors";

export type RetryableInquiry = {
  id: string;
  notification_status: "pending" | "sending" | "sent" | "failed";
};

export type InquiryRetryResult = "sent" | "already_sent" | "processing" | "not_found";
export type InquiryRetryAttemptStatus = "sent" | "failed";

export async function retryNotification<T extends RetryableInquiry>(
  inquiryId: string,
  dependencies: {
    load: (id: string) => Promise<T | null>;
    claim: (id: string, staleBefore: string, attemptedAt: string, attemptId: string) => Promise<boolean>;
    getStatus: (id: string) => Promise<RetryableInquiry["notification_status"] | null>;
    send: (inquiry: T, attemptId: string) => Promise<void>;
    finish: (id: string, attemptId: string, status: InquiryRetryAttemptStatus) => Promise<boolean>;
    now?: () => Date;
    createAttemptId?: () => string;
  },
): Promise<InquiryRetryResult> {
  const inquiry = await dependencies.load(inquiryId);
  if (!inquiry) return "not_found";
  if (inquiry.notification_status === "sent") return "already_sent";

  const now = dependencies.now?.() ?? new Date();
  const attemptedAt = now.toISOString();
  const staleBefore = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
  const attemptId = dependencies.createAttemptId?.() ?? randomUUID();
  if (!await dependencies.claim(inquiry.id, staleBefore, attemptedAt, attemptId)) {
    return await dependencies.getStatus(inquiry.id) === "sent" ? "already_sent" : "processing";
  }

  try {
    await dependencies.send(inquiry, attemptId);
  } catch (sendError) {
    // SMTP can fail ambiguously after accepting a message. This remains at-least-once:
    // a later explicit retry may deliver a duplicate, but stale owners cannot change a newer claim.
    try {
      const markedFailed = await dependencies.finish(inquiry.id, attemptId, "failed");
      if (!markedFailed) return await dependencies.getStatus(inquiry.id) === "sent" ? "already_sent" : "processing";
    } catch (finishError) {
      throw new NotificationDeliveryUncertainError(new AggregateError([sendError, finishError], "Notification failed and its retry state could not be saved."));
    }
    throw new NotificationDeliveryUncertainError();
  }

  // If SMTP accepted the message but persisting `sent` fails, leave the claim untouched.
  // It will be recoverable after the lease expires; delivery may then be duplicated.
  let completed: boolean;
  try {
    completed = await dependencies.finish(inquiry.id, attemptId, "sent");
  } catch (error) {
    throw new NotificationDeliveryUncertainError(error);
  }
  if (!completed) {
    return await dependencies.getStatus(inquiry.id) === "sent" ? "already_sent" : "processing";
  }
  return "sent";
}
