"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CMS_ROLES, roleLabel, type CmsRole } from "@/lib/cms/permissions";

type Staff = { id: string; email: string | undefined; role: CmsRole; createdAt: string };

export function AdminStaffManagement() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/staff", { cache: "no-store" });
      const result = await response.json() as { staff?: Staff[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Staff accounts could not be loaded.");
      setStaff(result.staff ?? []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Staff accounts could not be loaded."); }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- Load the protected staff list when this panel opens.
  useEffect(() => { void refresh(); }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/staff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Staff access could not be updated.");
      setMessage("Invitation and role update completed. Ask the staff member to use the secure invitation link."); form.reset(); await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Staff access could not be updated."); }
    finally { setBusy(false); }
  }

  return <section className="cms-workspace cms-workspace--staff" aria-labelledby="cms-staff-title">
    <div className="cms-workspace__heading"><div><p className="admin-page__kicker">SUPER ADMINISTRATOR</p><h2 id="cms-staff-title">Staff access</h2></div></div>
    <p>Invite named staff accounts and assign one CMS role. This controls CMS access only; member accounts remain with MLN IT.</p>
    <form className="cms-workspace__fields" onSubmit={submit}>
      <label>Staff email<input autoComplete="email" maxLength={254} name="email" required type="email" /></label>
      <label>CMS role<select name="role" required>{CMS_ROLES.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}</select></label>
      <button className="button button--primary" disabled={busy} type="submit">{busy ? "Updating…" : "Invite / assign role"}</button>
    </form>
    {message ? <p className="cms-workspace__message" role="status">{message}</p> : null}
    <ul className="cms-workspace__items">{staff.map((person) => <li className="cms-workspace__item" key={person.id}><div className="cms-workspace__item-main"><h4>{person.email}</h4><p>{roleLabel(person.role)}</p><small>Account created {new Date(person.createdAt).toLocaleDateString()}</small></div></li>)}</ul>
  </section>;
}
