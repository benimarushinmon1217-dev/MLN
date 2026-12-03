"use client";

import { useState, type FormEvent } from "react";

export function AdminLoginForm() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/admin/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: form.get("email") }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Sign-in could not be started.");
      setSent(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Sign-in could not be started."); }
    finally { setBusy(false); }
  }

  if (sent) return <p className="admin-login__notice" role="status">If this email belongs to an invited CMS staff account, a secure sign-in link is on its way.</p>;
  return <form className="admin-login__form" onSubmit={submit}>
    <label htmlFor="admin-email">Staff email</label><input autoComplete="email" id="admin-email" maxLength={254} name="email" required type="email" />
    {error ? <p role="alert">{error}</p> : null}<button className="button button--primary" disabled={busy} type="submit">{busy ? "Sending link…" : "Email me a sign-in link"}</button>
  </form>;
}
