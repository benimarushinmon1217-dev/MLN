export const INQUIRY_CATEGORIES = ["product", "service", "partnership", "support", "other"] as const;
export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number];

export type InquiryInput = {
  requestId: string;
  name: string;
  email: string;
  contactNumber: string;
  category: InquiryCategory;
  message: string;
  consent: true;
  website: string;
};

export type InquiryFieldErrors = Partial<Record<"name" | "email" | "contactNumber" | "category" | "message" | "consent", string>>;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const controlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function parseInquiryInput(input: unknown): { data?: InquiryInput; errors: InquiryFieldErrors } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { errors: { message: "Enter the requested inquiry details." } };
  }

  const value = input as Record<string, unknown>;
  const errors: InquiryFieldErrors = {};
  const requestId = typeof value.requestId === "string" ? value.requestId : "";
  const name = typeof value.name === "string" ? value.name.trim().replace(controlCharacters, "") : "";
  const email = typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
  const contactNumber = typeof value.contactNumber === "string" ? value.contactNumber.trim().replace(controlCharacters, "") : "";
  const category = value.category;
  const message = typeof value.message === "string" ? value.message.trim().replace(controlCharacters, "") : "";
  const website = typeof value.website === "string" ? value.website : "";

  if (!uuidPattern.test(requestId)) errors.message = "Refresh the page and try again.";
  if (!name || name.length > 120) errors.name = "Enter a name up to 120 characters.";
  if (!emailPattern.test(email) || email.length > 254) errors.email = "Enter a valid email address.";
  if (contactNumber.length < 5 || contactNumber.length > 40 || !/[0-9]/.test(contactNumber)) errors.contactNumber = "Enter a valid contact number.";
  if (typeof category !== "string" || !INQUIRY_CATEGORIES.includes(category as InquiryCategory)) errors.category = "Choose an inquiry category.";
  if (!message || message.length > 5000) errors.message = "Enter a message up to 5,000 characters.";
  if (value.consent !== true) errors.consent = "Please read and accept the privacy notice.";
  if (website.length > 0 && website.length > 500) errors.message = "Invalid inquiry.";

  if (Object.keys(errors).length > 0) return { errors };

  return {
    data: {
      requestId,
      name,
      email,
      contactNumber,
      category: category as InquiryCategory,
      message,
      consent: true,
      website,
    },
    errors,
  };
}
