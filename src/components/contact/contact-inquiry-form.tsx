"use client";

import { useState, type FormEvent } from "react";

type FormFields = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

type FieldErrors = Partial<Record<keyof FormFields, string>>;

const initialFields: FormFields = {
  name: "",
  email: "",
  subject: "",
  message: "",
};

function validateFields(fields: FormFields): FieldErrors {
  const errors: FieldErrors = {};

  if (!fields.name.trim()) {
    errors.name = "Enter your name.";
  }

  if (!fields.email.trim()) {
    errors.email = "Enter your email address.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) {
    errors.email = "Enter an email address in a valid format.";
  }

  if (!fields.subject.trim()) {
    errors.subject = "Enter a subject.";
  }

  if (!fields.message.trim()) {
    errors.message = "Enter a message.";
  }

  return errors;
}

export function ContactInquiryForm() {
  const [fields, setFields] = useState(initialFields);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState("");

  function updateField(field: keyof FormFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setStatus("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateFields(fields);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setStatus("");
      return;
    }

    setStatus(
      "Your entries passed browser-side validation. This form is a UI-only demonstration; your message was not sent or stored.",
    );
  }

  return (
    <form className="contact-form" noValidate onSubmit={handleSubmit}>
      <div className="contact-form__notice">
        UI-only form: submitting does not send, email, or store your message.
      </div>
      {Object.keys(errors).length > 0 ? (
        <p className="contact-form__error-summary" role="alert">
          Please correct the highlighted fields before continuing.
        </p>
      ) : null}
      <div className="contact-form__field">
        <label htmlFor="contact-name">Name</label>
        <input
          autoComplete="name"
          id="contact-name"
          name="name"
          onChange={(event) => updateField("name", event.target.value)}
          required
          aria-describedby={errors.name ? "contact-name-error" : undefined}
          aria-invalid={Boolean(errors.name)}
          value={fields.name}
        />
        {errors.name ? (
          <span className="contact-form__field-error" id="contact-name-error">
            {errors.name}
          </span>
        ) : null}
      </div>
      <div className="contact-form__field">
        <label htmlFor="contact-email">Email</label>
        <input
          autoComplete="email"
          id="contact-email"
          name="email"
          onChange={(event) => updateField("email", event.target.value)}
          required
          aria-describedby={errors.email ? "contact-email-error" : undefined}
          aria-invalid={Boolean(errors.email)}
          type="email"
          value={fields.email}
        />
        {errors.email ? (
          <span className="contact-form__field-error" id="contact-email-error">
            {errors.email}
          </span>
        ) : null}
      </div>
      <div className="contact-form__field">
        <label htmlFor="contact-subject">Subject</label>
        <input
          id="contact-subject"
          name="subject"
          onChange={(event) => updateField("subject", event.target.value)}
          required
          aria-describedby={errors.subject ? "contact-subject-error" : undefined}
          aria-invalid={Boolean(errors.subject)}
          value={fields.subject}
        />
        {errors.subject ? (
          <span className="contact-form__field-error" id="contact-subject-error">
            {errors.subject}
          </span>
        ) : null}
      </div>
      <div className="contact-form__field">
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          name="message"
          onChange={(event) => updateField("message", event.target.value)}
          required
          aria-describedby={errors.message ? "contact-message-error" : undefined}
          aria-invalid={Boolean(errors.message)}
          rows={6}
          value={fields.message}
        />
        {errors.message ? (
          <span className="contact-form__field-error" id="contact-message-error">
            {errors.message}
          </span>
        ) : null}
      </div>
      <button className="button button--primary contact-form__submit" type="submit">
        Submit
      </button>
      {status ? (
        <p className="contact-form__status" role="status">
          {status}
        </p>
      ) : null}
    </form>
  );
}
