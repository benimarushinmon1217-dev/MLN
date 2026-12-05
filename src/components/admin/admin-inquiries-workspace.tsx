"use client";

import { useCallback, useEffect, useState } from "react";

type Inquiry = { id: string; name: string; email: string; contact_number: string; category: string; message: string; submitted_at: string; expires_at: string; notification_status: string };

export function AdminInquiriesWorkspace() {
  const [items, setItems] = useState<Inquiry[]>([]);
  const [message, setMessage] = useState("");
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/inquiries", { cache: "no-store" });
      const result = await response.json() as { inquiries?: Inquiry[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Inquiry records could not be loaded.");
      setItems(result.inquiries ?? []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Inquiry records could not be loaded."); }
  }, []);
  const retryNotification = useCallback(async (id: string) => {
    setMessage("");
    setRetryingId(id);
    try {
      const response = await fetch(`/api/admin/inquiries/${encodeURIComponent(id)}/retry`, { method: "POST" });
      const result = await response.json() as { alreadySent?: boolean; error?: string };
      if (!response.ok) throw new Error(result.error ?? "The inquiry notification could not be retried.");
      setMessage(result.alreadySent ? "This notification was already sent." : "The inquiry notification was sent.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The inquiry notification could not be retried.");
    } finally {
      setRetryingId(null);
    }
  }, [refresh]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Load private inquiry records when the restricted panel opens.
  useEffect(() => { void refresh(); }, [refresh]);

  return <section className="cms-workspace cms-workspace--inquiries" aria-labelledby="cms-inquiries-title">
    <div className="cms-workspace__heading"><div><p className="admin-page__kicker">SUPER ADMINISTRATOR ONLY</p><h2 id="cms-inquiries-title">Customer inquiries</h2></div><button className="cms-workspace__refresh" onClick={() => void refresh()} type="button">Refresh</button></div>
    <p>Private contact details are shown only to the Super Administrator and are removed after each record’s approved retention period.</p>
    {message ? <p className="cms-workspace__message" role="status">{message}</p> : null}
    {items.length ? <ul className="cms-workspace__items">{items.map((item) => <li className="cms-workspace__item" key={item.id}><article className="cms-workspace__item-main"><span className="cms-workspace__badge">{item.category}</span><h3>{item.name}</h3><p><a href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a> · <a href={`tel:${encodeURIComponent(item.contact_number)}`}>{item.contact_number}</a></p><p>{item.message}</p><small>Received {new Date(item.submitted_at).toLocaleString()} · Notification: {item.notification_status} · Expires {new Date(item.expires_at).toLocaleDateString()}</small>{item.notification_status !== "sent" ? <p><button className="cms-workspace__refresh" disabled={retryingId === item.id} onClick={() => void retryNotification(item.id)} type="button">{retryingId === item.id ? "Retrying…" : "Retry email notification"}</button></p> : null}</article></li>)}</ul> : <p className="cms-workspace__empty">No inquiries are waiting in this workspace.</p>}
  </section>;
}
