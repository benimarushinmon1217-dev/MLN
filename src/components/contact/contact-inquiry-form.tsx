"use client";

import { useRef, useState, type FormEvent } from "react";
import { INQUIRY_CATEGORIES, type InquiryCategory } from "@/lib/inquiries/validation";
import { canAcceptInquiryForm } from "@/lib/inquiries/form-state";

type FormFields = {
  name: string;
  email: string;
  contactNumber: string;
  category: InquiryCategory | "";
  message: string;
  consent: boolean;
  website: string;
};

type FieldErrors = Partial<Record<"name" | "email" | "contactNumber" | "category" | "message" | "consent", string>>;
type InquiryPrivacyNotice = { version: string; text: string; privacyContactEmail: string; retentionDays: number } | null;

const initialFields: FormFields = {
  name: "",
  email: "",
  contactNumber: "",
  category: "",
  message: "",
  consent: false,
  website: "",
};

const categoryLabels: Record<InquiryCategory, string> = {
  product: "Product inquiry",
  service: "Service inquiry",
  partnership: "Partnership",
  support: "Customer support",
  other: "Other",
};

export function ContactInquiryForm({
  privacyNotice,
  active,
}: {
  privacyNotice: InquiryPrivacyNotice;
  active: boolean;
}) {
  const [fields, setFields] = useState(initialFields);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const requestId = useRef("");
  const fieldsDisabled = !canAcceptInquiryForm({
    active,
    hasApprovedPrivacyNotice: Boolean(privacyNotice),
    sending,
  });

  function updateField<K extends keyof FormFields>(field: K, value: FormFields[K]) {
    setFields((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setStatus(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    if (!canAcceptInquiryForm({ active, hasApprovedPrivacyNotice: Boolean(privacyNotice), sending })) return;

    const nextErrors: FieldErrors = {};
    if (!fields.name.trim() || fields.name.length > 120) nextErrors.name = "Enter a name up to 120 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()) || fields.email.length > 254) nextErrors.email = "Enter a valid email address.";
    if (fields.contactNumber.trim().length < 5 || fields.contactNumber.length > 40 || !/[0-9]/.test(fields.contactNumber)) nextErrors.contactNumber = "Enter a valid contact number.";
    if (!fields.category) nextErrors.category = "Choose an inquiry category.";
    if (!fields.message.trim() || fields.message.length > 5000) nextErrors.message = "Enter a message up to 5,000 characters.";
    if (privacyNotice && !fields.consent) nextErrors.consent = "Please read and accept the privacy notice.";
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    requestId.current ||= crypto.randomUUID();
    setSending(true);
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, requestId: requestId.current }),
      });
      const result = (await response.json()) as { error?: string; fields?: FieldErrors };

      if (!response.ok) {
        if (response.status === 400 && result.fields) setErrors(result.fields);
        setStatus({ kind: "error", text: result.error ?? "We couldn't submit your inquiry. Please try again later." });
        return;
      }

      requestId.current = "";
      setFields(initialFields);
      setErrors({});
      setStatus({ kind: "success", text: "Your inquiry was received. MLN will follow up using the contact details you provided." });
    } catch {
      setStatus({ kind: "error", text: "We couldn't reach the inquiry service. Your details are still here; please try again." });
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="contact-form" noValidate onSubmit={handleSubmit}>
      <div className={`contact-form__notice${active && privacyNotice ? " contact-form__notice--approved" : ""}`}>
        {active && privacyNotice ? (
          <>
            <strong>Privacy notice</strong>
            <p>{privacyNotice.text}</p>
            <p>
              MLN privacy contact: <a href={`mailto:${privacyNotice.privacyContactEmail}`}>{privacyNotice.privacyContactEmail}</a>
              <br />
              Record retention: {privacyNotice.retentionDays} days after submission.
            </p>
          </>
        ) : (
          <>
            <strong>Inquiry service not active yet</strong>
            <p>MLN is completing its secure inquiry connection and approved privacy notice. Please do not enter personal information until the form is enabled.</p>
          </>
        )}
      </div>

      {Object.keys(errors).length > 0 ? (
        <p className="contact-form__error-summary" role="alert">Please correct the highlighted fields before continuing.</p>
      ) : null}

      <div className="contact-form__field">
        <label htmlFor="contact-name">Name</label>
        <input autoComplete="name" disabled={fieldsDisabled} id="contact-name" name="name" maxLength={120} onChange={(event) => updateField("name", event.target.value)} required aria-describedby={errors.name ? "contact-name-error" : undefined} aria-invalid={Boolean(errors.name)} value={fields.name} />
        {errors.name ? <span className="contact-form__field-error" id="contact-name-error">{errors.name}</span> : null}
      </div>
      <div className="contact-form__field">
        <label htmlFor="contact-email">Email</label>
        <input autoComplete="email" disabled={fieldsDisabled} id="contact-email" name="email" maxLength={254} onChange={(event) => updateField("email", event.target.value)} required aria-describedby={errors.email ? "contact-email-error" : undefined} aria-invalid={Boolean(errors.email)} type="email" value={fields.email} />
        {errors.email ? <span className="contact-form__field-error" id="contact-email-error">{errors.email}</span> : null}
      </div>
      <div className="contact-form__field">
        <label htmlFor="contact-number">Contact number</label>
        <input autoComplete="tel" disabled={fieldsDisabled} id="contact-number" name="contactNumber" maxLength={40} onChange={(event) => updateField("contactNumber", event.target.value)} required aria-describedby={errors.contactNumber ? "contact-number-error" : undefined} aria-invalid={Boolean(errors.contactNumber)} type="tel" value={fields.contactNumber} />
        {errors.contactNumber ? <span className="contact-form__field-error" id="contact-number-error">{errors.contactNumber}</span> : null}
      </div>
      <div className="contact-form__field">
        <label htmlFor="contact-category">Inquiry category</label>
        <select disabled={fieldsDisabled} id="contact-category" name="category" onChange={(event) => updateField("category", event.target.value as FormFields["category"])} required aria-describedby={errors.category ? "contact-category-error" : undefined} aria-invalid={Boolean(errors.category)} value={fields.category}>
          <option value="">Choose a category</option>
          {INQUIRY_CATEGORIES.map((category) => <option key={category} value={category}>{categoryLabels[category]}</option>)}
        </select>
        {errors.category ? <span className="contact-form__field-error" id="contact-category-error">{errors.category}</span> : null}
      </div>
      <div className="contact-form__field">
        <label htmlFor="contact-message">Message</label>
        <textarea disabled={fieldsDisabled} id="contact-message" name="message" maxLength={5000} onChange={(event) => updateField("message", event.target.value)} required aria-describedby={errors.message ? "contact-message-error" : undefined} aria-invalid={Boolean(errors.message)} rows={6} value={fields.message} />
        {errors.message ? <span className="contact-form__field-error" id="contact-message-error">{errors.message}</span> : null}
      </div>

      <div className="contact-form__honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Leave this field blank</label>
        <input autoComplete="off" disabled={fieldsDisabled} id="contact-website" name="website" onChange={(event) => updateField("website", event.target.value)} tabIndex={-1} value={fields.website} />
      </div>

      <label className="contact-form__consent">
        <input checked={fields.consent} disabled={fieldsDisabled} onChange={(event) => updateField("consent", event.target.checked)} type="checkbox" />
        <span>I have read the privacy notice and consent to MLN using these details to respond to my inquiry.</span>
      </label>
      {errors.consent ? <span className="contact-form__field-error" role="alert">{errors.consent}</span> : null}
      <button className="button button--primary contact-form__submit" disabled={fieldsDisabled} type="submit">
        {sending ? "Sending…" : "Submit inquiry"}
      </button>
      {status ? <p className={`contact-form__status contact-form__status--${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>{status.text}</p> : null}
    </form>
  );
}
