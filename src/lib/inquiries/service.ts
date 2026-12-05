import "server-only";

import { createHmac, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import type { InquiryServiceResult } from "./handler";
import type { InquiryInput } from "./validation";
import { getApprovedSiteOrigin } from "@/lib/site-origin";
import { retryNotification } from "./retry-state-machine";

type InquiryConfig = {
  supabaseUrl: string;
  supabaseSecretKey: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
  smtpFrom: string;
  notificationTo: string;
  privacyNoticeVersion: string;
  privacyNoticeText: string;
  privacyContactEmail: string;
  retentionDays: number;
};

let client: SupabaseClient | null = null;

function getConfig(): InquiryConfig | null {
  const {
    NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SECRET_KEY,
    MLN_SMTP_HOST,
    MLN_SMTP_PORT,
    MLN_SMTP_USER,
    MLN_SMTP_PASSWORD,
    MLN_SMTP_FROM,
    MLN_INQUIRY_NOTIFICATION_TO,
    MLN_INQUIRY_PRIVACY_NOTICE_APPROVED,
    MLN_INQUIRY_PRIVACY_NOTICE_VERSION,
    MLN_INQUIRY_PRIVACY_NOTICE_TEXT,
    MLN_PRIVACY_CONTACT_EMAIL,
    MLN_INQUIRY_RETENTION_DAYS,
  } = process.env;

  const smtpPort = Number(MLN_SMTP_PORT);
  const retentionDays = Number(MLN_INQUIRY_RETENTION_DAYS);
  if (
    !NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SECRET_KEY || !getApprovedSiteOrigin() ||
    !MLN_SMTP_HOST || !Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535 ||
    !MLN_SMTP_USER || !MLN_SMTP_PASSWORD || !validEmail(MLN_SMTP_FROM) ||
    !validEmail(MLN_INQUIRY_NOTIFICATION_TO) || MLN_INQUIRY_PRIVACY_NOTICE_APPROVED !== "true" ||
    !MLN_INQUIRY_PRIVACY_NOTICE_VERSION || !MLN_INQUIRY_PRIVACY_NOTICE_TEXT ||
    !validEmail(MLN_PRIVACY_CONTACT_EMAIL) || !Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650
  ) return null;

  return {
    supabaseUrl: NEXT_PUBLIC_SUPABASE_URL,
    supabaseSecretKey: SUPABASE_SECRET_KEY,
    smtpHost: MLN_SMTP_HOST,
    smtpPort,
    smtpUser: MLN_SMTP_USER,
    smtpPassword: MLN_SMTP_PASSWORD,
    smtpFrom: MLN_SMTP_FROM,
    notificationTo: MLN_INQUIRY_NOTIFICATION_TO,
    privacyNoticeVersion: MLN_INQUIRY_PRIVACY_NOTICE_VERSION,
    privacyNoticeText: MLN_INQUIRY_PRIVACY_NOTICE_TEXT,
    privacyContactEmail: MLN_PRIVACY_CONTACT_EMAIL,
    retentionDays,
  };
}

export function isInquiryServiceConfigured(): boolean {
  return getConfig() !== null;
}

export function getApprovedInquiryPrivacyNotice(): { version: string; text: string; privacyContactEmail: string; retentionDays: number } | null {
  const config = getConfig();
  if (!config) return null;
  return {
    version: config.privacyNoticeVersion,
    text: config.privacyNoticeText,
    privacyContactEmail: config.privacyContactEmail,
    retentionDays: config.retentionDays,
  };
}

function getAdminClient(config: InquiryConfig): SupabaseClient {
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client;
}

export async function consumeInquiryRateLimit(address: string): Promise<boolean> {
  const config = getConfig();
  if (!config) throw new Error("Inquiry service is not configured.");

  const database = getAdminClient(config);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const windowStartMs = Math.floor(now / windowMs) * windowMs;
  const windowStart = new Date(windowStartMs).toISOString();
  const expiresAt = new Date(windowStartMs + windowMs).toISOString();
  const bucketKey = createHmac("sha256", config.supabaseSecretKey).update(address).digest("hex");

  for (let slot = 1; slot <= 5; slot += 1) {
    const { data, error } = await database
      .from("customer_inquiry_rate_limits")
      .upsert({ bucket_key: bucketKey, window_start: windowStart, slot, expires_at: expiresAt }, {
        onConflict: "bucket_key,window_start,slot",
        ignoreDuplicates: true,
      })
      .select("slot")
      .maybeSingle();
    if (error) throw error;
    if (data) {
      await database.from("customer_inquiry_rate_limits").delete().lt("expires_at", new Date().toISOString()).limit(200);
      return true;
    }
  }
  return false;
}

export async function submitInquiry(input: InquiryInput, address: string): Promise<InquiryServiceResult> {
  const config = getConfig();
  if (!config) throw new Error("Inquiry service is not configured.");

  const database = getAdminClient(config);
  const ipHash = createHmac("sha256", config.supabaseSecretKey).update(address).digest("hex");
  let inquiry = await getExistingInquiry(database, input.requestId);

  if (inquiry) {
    if (
      inquiry.ip_hash !== ipHash || inquiry.name !== input.name || inquiry.email !== input.email ||
      inquiry.contact_number !== input.contactNumber || inquiry.category !== input.category || inquiry.message !== input.message
    ) throw new Error("Request identifier has already been used.");
  } else {
    const retention = new Date(Date.now() + config.retentionDays * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await database.from("customer_inquiries").insert({
      request_id: input.requestId,
      name: input.name,
      email: input.email,
      contact_number: input.contactNumber,
      category: input.category,
      message: input.message,
      privacy_notice_version: config.privacyNoticeVersion,
      ip_hash: ipHash,
      expires_at: retention,
    }).select("id,ip_hash,name,email,contact_number,category,message,notification_status,notification_attempted_at,notification_sent_at,notification_attempt_id").single();

    if (error?.code === "23505") {
      inquiry = await getExistingInquiry(database, input.requestId);
      if (!inquiry) throw error;
      if (
        inquiry.ip_hash !== ipHash || inquiry.name !== input.name || inquiry.email !== input.email ||
        inquiry.contact_number !== input.contactNumber || inquiry.category !== input.category || inquiry.message !== input.message
      ) throw new Error("Request identifier has already been used.");
    } else if (error || !data) {
      throw error ?? new Error("Inquiry could not be stored.");
    } else {
      inquiry = data;
    }
  }

  if (!inquiry) throw new Error("Inquiry could not be retrieved.");
  const result = await runInquiryNotificationRetry(database, config, inquiry.id);
  if (result === "sent") return "created";
  if (result === "already_sent") return "already_received";
  return "notification_pending";
}

export async function retryInquiryNotification(inquiryId: string): Promise<"sent" | "already_sent" | "processing" | "not_found"> {
  const config = getConfig();
  if (!config) throw new Error("Inquiry service is not configured.");

  const database = getAdminClient(config);
  return runInquiryNotificationRetry(database, config, inquiryId);
}

function runInquiryNotificationRetry(database: SupabaseClient, config: InquiryConfig, inquiryId: string) {
  return retryNotification(inquiryId, {
    load: async (id) => {
      const { data, error } = await database.from("customer_inquiries")
        .select("id,ip_hash,name,email,contact_number,category,message,notification_status,notification_attempted_at,notification_sent_at,notification_attempt_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as ExistingInquiry | null;
    },
    claim: async (id, staleBefore, attemptedAt, attemptId) => {
      const { data, error } = await database.from("customer_inquiries")
        .update({ notification_status: "sending", notification_attempted_at: attemptedAt, notification_attempt_id: attemptId })
        .eq("id", id)
        .or(`notification_status.eq.pending,notification_status.eq.failed,and(notification_status.eq.sending,notification_attempted_at.lt.${staleBefore})`)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    getStatus: async (id) => {
      const { data, error } = await database.from("customer_inquiries")
        .select("notification_status")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return (data?.notification_status as ExistingInquiry["notification_status"] | undefined) ?? null;
    },
    send: async (inquiry, attemptId) => {
      const { data, error } = await database.from("customer_inquiries")
        .select("id")
        .eq("id", inquiry.id)
        .eq("notification_status", "sending")
        .eq("notification_attempt_id", attemptId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Notification claim is no longer owned by this worker.");
      await sendInquiryNotification(config, inquiry);
    },
    finish: async (id, attemptId, status) => {
      const values = status === "sent"
        ? { notification_status: "sent", notification_sent_at: new Date().toISOString() }
        : { notification_status: "failed" };
      const { data, error } = await database.from("customer_inquiries").update(values)
        .eq("id", id)
        .eq("notification_status", "sending")
        .eq("notification_attempt_id", attemptId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    createAttemptId: randomUUID,
  });
}

type ExistingInquiry = {
  id: string;
  ip_hash: string;
  name: string;
  email: string;
  contact_number: string;
  category: string;
  message: string;
  notification_status: "pending" | "sending" | "sent" | "failed";
  notification_attempted_at: string | null;
  notification_sent_at: string | null;
  notification_attempt_id: string | null;
};

async function getExistingInquiry(database: SupabaseClient, requestId: string): Promise<ExistingInquiry | null> {
  const { data, error } = await database.from("customer_inquiries")
    .select("id,ip_hash,name,email,contact_number,category,message,notification_status,notification_attempted_at,notification_sent_at,notification_attempt_id")
    .eq("request_id", requestId)
    .maybeSingle();
  if (error) throw error;
  return data as ExistingInquiry | null;
}

async function sendInquiryNotification(config: InquiryConfig, inquiry: Pick<ExistingInquiry, "id" | "email" | "category" | "name" | "contact_number" | "message">): Promise<void> {
  const transport = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    requireTLS: config.smtpPort !== 465,
    auth: { user: config.smtpUser, pass: config.smtpPassword },
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  await transport.sendMail({
    from: config.smtpFrom,
    to: config.notificationTo,
    replyTo: inquiry.email,
    subject: `MLN public inquiry — ${inquiry.category}`,
    text: [
      `Name: ${inquiry.name}`,
      `Email: ${inquiry.email}`,
      `Contact number: ${inquiry.contact_number}`,
      `Category: ${inquiry.category}`,
      "",
      "Message:",
      inquiry.message,
    ].join("\n"),
    html: `<h2>MLN public inquiry</h2><p><strong>Name:</strong> ${escapeHtml(inquiry.name)}</p><p><strong>Email:</strong> ${escapeHtml(inquiry.email)}</p><p><strong>Contact number:</strong> ${escapeHtml(inquiry.contact_number)}</p><p><strong>Category:</strong> ${escapeHtml(inquiry.category)}</p><p><strong>Message:</strong></p><p>${escapeHtml(inquiry.message).replace(/\n/g, "<br>")}</p>`,
  });
}

function validEmail(value: string | undefined): value is string {
  return Boolean(value && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}
