"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AdminSignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signOut() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign-out could not be completed. Please retry.");
      window.dispatchEvent(new Event("mln:cms-session-changed"));
      router.replace("/admin");
      router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Sign-out could not be completed."); setBusy(false); }
  }
  return <span className="admin-sign-out"><button className="cms-workspace__refresh" disabled={busy} onClick={() => void signOut()} type="button">{busy ? "Signing out…" : "Sign out"}</button>{error ? <span role="alert">{error}</span> : null}</span>;
}
