"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { CmsRole } from "@/lib/cms/permissions";

type Content = {
  id: string; content_type: "bulletin" | "product"; title: string; slug: string; summary: string;
  content_data: { body?: string; category?: string; media_asset_id?: string | null; pinned?: boolean; spotlight?: boolean }; status: "draft" | "in_review" | "published" | "archived"; publish_at: string | null; unpublish_at: string | null;
  updated_at: string; created_by: string | null;
};
type Media = { id: string; original_name: string; mime_type: string; byte_size: number; alt_text: string; status: "draft" | "published" | "archived"; uploaded_by: string | null };
const typeLabels = { bulletin: "Bulletin", product: "Product" };
const statusLabels = { draft: "Draft", in_review: "In review", published: "Published", archived: "Archived" };
const statusGuidance = {
  draft: "Private to the CMS. Submit it for review when the copy and image are ready.",
  in_review: "Waiting for an authorized reviewer to publish it or return it for changes.",
  published: "Live on the public website. Editing it sends it back to draft for review.",
  archived: "Hidden from the public website. An administrator or moderator can restore it as a draft.",
};
const mediaStatusGuidance = { draft: "Private until approved", published: "Approved and available to attach", archived: "Archived and unavailable" };
const roleGuidance: Record<CmsRole, string> = {
  super_admin: "You can manage content and media, publish updates, and use the additional staff and inquiry tools below.",
  administrator: "You can manage content and media, review submissions, publish or archive updates, and remove content.",
  moderator: "You can manage content and media, review submissions, publish or archive updates, and return drafts for changes.",
  content_editor: "You can prepare and edit drafts, then submit them for review. A moderator or administrator publishes them.",
};
const bulletinCategories = ["Announcement", "New product launch", "Event", "Promotion", "Company news", "Achievement / milestone", "Service update", "Holiday / seasonal", "Community / partnership", "Other"];
const bulletinTemplates = [
  { category: "New product launch", title: "Introducing [product name]", slug: "new-product-launch", summary: "Meet [product name], now available from MLN.", body: "We’re pleased to introduce [product name].\n\nWhat it offers: [key benefit]\nAvailability: [date or details]\n\nContact us to learn more." },
  { category: "Announcement", title: "An update from MLN", slug: "mln-announcement", summary: "Read the latest announcement from MLN.", body: "We’d like to share an update about [topic].\n\n[Add the important details]\n\nFor questions, contact [contact details]." },
  { category: "Event", title: "Join us for [event name]", slug: "upcoming-event", summary: "Save the date for [event name].", body: "You’re invited to [event name].\n\nDate and time: [date and time]\nLocation: [venue or online details]\nHow to join: [registration or attendance details]" },
  { category: "Promotion", title: "A special offer from MLN", slug: "mln-special-offer", summary: "Discover this limited-time offer from MLN.", body: "Enjoy [offer details] from [start date] to [end date].\n\nWho can join: [eligibility]\nHow to avail: [steps]\nTerms: [important conditions]" },
  { category: "Company news", title: "What’s new at MLN", slug: "company-news", summary: "A company update from Modern Life Network.", body: "Here’s what’s new at MLN: [update].\n\n[Add context and what it means for customers or partners.]" },
  { category: "Achievement / milestone", title: "Celebrating [milestone]", slug: "mln-milestone", summary: "We’re celebrating an important milestone.", body: "We’re proud to celebrate [milestone].\n\nThank you to [people or community] for helping make this possible. [Add details.]" },
  { category: "Service update", title: "Service update: [service name]", slug: "service-update", summary: "An update about [service name].", body: "Service: [service name]\nWhat’s changing: [details]\nWhen: [date and time]\nWhat you need to do: [steps, if any]\n\nWe appreciate your understanding." },
  { category: "Holiday / seasonal", title: "[Season or holiday] greetings from MLN", slug: "seasonal-greetings", summary: "Warm wishes from everyone at MLN.", body: "Warm wishes to our customers and community this [season or holiday]. [Add your message and any relevant operating schedule.]" },
  { category: "Community / partnership", title: "MLN partners with [organization]", slug: "community-partnership", summary: "Learn about MLN’s work with [organization].", body: "MLN is partnering with [organization] to [shared goal].\n\nWhat we’ll do: [details]\nWho benefits: [community]\nLearn more: [link or contact details]" },
  { category: "Other", title: "Important notice: [topic]", slug: "important-notice", summary: "Important information about [topic].", body: "Please note: [important information].\n\nEffective date: [date]\nWhat this means: [details]\nFor help: [contact details]" },
];

export function AdminCmsWorkspace({ role, userId }: { role: CmsRole; userId: string }) {
  const [items, setItems] = useState<Content[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [editing, setEditing] = useState<Content | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [contentType, setContentType] = useState<"bulletin" | "product">("bulletin");

  const refresh = useCallback(async () => {
    try {
      const [contentResponse, mediaResponse] = await Promise.all([fetch("/api/admin/content", { cache: "no-store" }), fetch("/api/admin/media", { cache: "no-store" })]);
      const contentResult = await contentResponse.json() as { content?: Content[]; error?: string };
      const mediaResult = await mediaResponse.json() as { media?: Media[]; error?: string };
      if (!contentResponse.ok) throw new Error(contentResult.error ?? "Content could not be loaded.");
      if (!mediaResponse.ok) throw new Error(mediaResult.error ?? "Media library could not be loaded.");
      setItems(contentResult.content ?? []); setMedia(mediaResult.media ?? []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Workspace could not be loaded."); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Load the authenticated CMS data when the workspace opens.
  useEffect(() => { void refresh(); }, [refresh]);

  async function sendJson(url: string, method: "POST" | "PATCH", payload: object, success: string) {
    setBusy(true);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { error?: string; fields?: string[] };
      if (!response.ok) throw new Error([result.error ?? "The change could not be saved.", ...(result.fields ?? [])].join(" "));
      setMessage(success); await refresh();
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : "The change could not be saved."); return false; }
    finally { setBusy(false); }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const payload = Object.fromEntries(new FormData(form).entries());
    if (await sendJson("/api/admin/content", "POST", payload, "Draft saved.")) { form.reset(); setContentType("bulletin"); }
  }
  async function edit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editing) return;
    const success = await sendJson(`/api/admin/content/${editing.id}`, "PATCH", Object.fromEntries(new FormData(event.currentTarget).entries()), "Draft updated.");
    if (success) setEditing(null);
  }
  async function act(item: Content, action: "submit" | "return_to_draft" | "publish" | "schedule_unpublish" | "archive" | "save_draft") {
    const rawSchedule = action === "publish" ? document.querySelector<HTMLInputElement>(`#publish-at-${item.id}`)?.value : action === "schedule_unpublish" ? document.querySelector<HTMLInputElement>(`#unpublish-at-${item.id}`)?.value : "";
    const schedule = rawSchedule ? new Date(rawSchedule).toISOString() : undefined;
    const message = action === "schedule_unpublish" ? "Unpublish time scheduled." : schedule ? "Publication scheduled." : "Content status updated.";
    await sendJson(`/api/admin/content/${item.id}`, "PATCH", { action, ...(schedule ? { [action === "schedule_unpublish" ? "unpublishAt" : "publishAt"]: schedule } : {}) }, message);
  }
  async function deleteItem(item: Content) {
    if (!window.confirm(`Permanently delete “${item.title}”? The audit record will remain, but the content will be removed.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/content/${item.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Content could not be deleted.");
      setMessage("Content permanently deleted."); await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Content could not be deleted."); }
    finally { setBusy(false); }
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true);
    try {
      const response = await fetch("/api/admin/media", { method: "POST", body: new FormData(form) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Media could not be uploaded.");
      form.reset(); setMessage("File uploaded as a private draft; a publisher must approve it before public access."); await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Media could not be uploaded."); }
    finally { setBusy(false); }
  }
  async function setMediaStatus(item: Media, status: "published" | "archived") {
    await sendJson(`/api/admin/media/${item.id}`, "PATCH", { status }, "Media status updated.");
  }
  async function deleteMedia(item: Media) {
    if (!window.confirm(`Permanently delete “${item.original_name}” from the media library? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/media/${item.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Media could not be deleted.");
      setMessage("Media deleted."); await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Media could not be deleted."); }
    finally { setBusy(false); }
  }

  return <section className="cms-workspace" aria-labelledby="cms-workspace-title">
    <div className="cms-workspace__heading"><div><p className="admin-page__kicker">CONTENT WORKSPACE</p><h2 id="cms-workspace-title">Public website content</h2></div><button className="cms-workspace__refresh" disabled={busy || loading} onClick={() => { setLoading(true); void refresh(); }} type="button">Refresh</button></div>
    <aside className="cms-workspace__guide" aria-labelledby="cms-guide-title">
      <div className="cms-workspace__guide-intro"><p className="admin-page__kicker">START HERE</p><h3 id="cms-guide-title">How to get an update onto the website</h3><p>{roleGuidance[role]}</p></div>
      <ol className="cms-workspace__steps">
        <li><span>1</span><div><strong>Upload media</strong><p>Add alt text and rights information. New files stay private until approved.</p></div></li>
        <li><span>2</span><div><strong>Create a draft</strong><p>Choose a bulletin or product, add the copy, and attach approved media if needed. Services are fixed website content.</p></div></li>
        <li><span>3</span><div><strong>Review and publish</strong><p>Editors submit for review. Moderators and administrators check the content, then publish now or schedule it.</p></div></li>
      </ol>
      <details className="cms-workspace__status-help"><summary>What do the content statuses mean?</summary><dl>{Object.entries(statusLabels).map(([status, label]) => <div key={status}><dt>{label}</dt><dd>{statusGuidance[status as keyof typeof statusGuidance]}</dd></div>)}</dl></details>
    </aside>
    <form className="cms-workspace__form cms-workspace__form--upload" onSubmit={upload}>
      <h3>Upload media for review</h3><p>Choose JPEG, PNG, WebP, or PDF up to 10 MiB. Add alt text for images and a rights / credit note. Uploads stay private until approved by an authorized publisher.</p>
      <div className="cms-workspace__fields"><label className="cms-workspace__wide">File<input accept="image/jpeg,image/png,image/webp,application/pdf" name="file" required type="file" /></label><label>Image alt text<input maxLength={300} name="altText" /></label><label>Caption<input maxLength={500} name="caption" /></label><label className="cms-workspace__wide">Rights / credit note<input maxLength={500} name="rightsNote" /></label></div>
      <button className="button button--secondary" disabled={busy} type="submit">Upload as draft</button>
    </form>
    <section className="cms-workspace__media" aria-labelledby="cms-media-title">
      <div className="cms-workspace__list-heading cms-workspace__list-heading--media"><h3 id="cms-media-title">Media library</h3><span>{media.length} files</span></div>
      {media.length ? <ul className="cms-workspace__items">{media.map((asset) => <li className="cms-workspace__item" key={asset.id}><div className="cms-workspace__item-main"><span className={`cms-workspace__badge cms-workspace__badge--${asset.status}`}>{statusLabels[asset.status]}</span><h4>{asset.original_name}</h4><p>{asset.mime_type} · {(asset.byte_size / 1024).toFixed(0)} KB</p><small>{mediaStatusGuidance[asset.status]}</small>{asset.alt_text ? <small>Alt: {asset.alt_text}</small> : null}</div><div className="cms-workspace__actions">{asset.status !== "published" && role !== "content_editor" && <button disabled={busy} onClick={() => void setMediaStatus(asset, "published")} type="button">Approve media</button>}{asset.status !== "archived" && role !== "content_editor" && <button disabled={busy} onClick={() => void setMediaStatus(asset, "archived")} type="button">Archive</button>}{role === "super_admin" && <button className="cms-workspace__danger" disabled={busy} onClick={() => void deleteMedia(asset)} type="button">Delete media</button>}</div></li>)}</ul> : <p className="cms-workspace__empty">No media uploaded yet. Upload a file above; it will stay private until approved.</p>}
    </section>

<form className="cms-workspace__form cms-workspace__form--create" onSubmit={create}>
      <h3>Create a draft</h3><div className="cms-workspace__fields">
        <label>Content type<select name="contentType" onChange={(event) => setContentType(event.target.value as "bulletin" | "product")} required value={contentType}><option value="bulletin">Bulletin / publication</option><option value="product">Product</option></select></label>
        {contentType === "bulletin" ? <label>Quick start<select defaultValue="" onChange={(event) => { const preset = bulletinTemplates.find((template) => template.title === event.currentTarget.value); const form = event.currentTarget.form; if (!preset || !form) return; (form.elements.namedItem("title") as HTMLInputElement).value = preset.title; (form.elements.namedItem("slug") as HTMLInputElement).value = preset.slug; (form.elements.namedItem("category") as HTMLSelectElement).value = preset.category; (form.elements.namedItem("summary") as HTMLInputElement).value = preset.summary; (form.elements.namedItem("body") as HTMLTextAreaElement).value = preset.body; }}><option value="">Choose a bulletin template…</option>{bulletinTemplates.map((template) => <option key={template.title} value={template.title}>{template.category}</option>)}</select></label> : null}
        <label>Title<input name="title" maxLength={160} required /></label><label>URL slug<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} placeholder="company-update" required /></label>
        {contentType === "bulletin" ? <label className="cms-workspace__wide">Bulletin category<select name="category"><option value="">Choose a category (optional)</option>{bulletinCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label> : <label className="cms-workspace__wide">Product category (optional)<input name="category" maxLength={80} /></label>}
        {contentType === "product" ? <div className="cms-workspace__wide cms-workspace__product-flags"><label><input name="pinned" type="checkbox" value="true" /> Pin near the top of product listings</label><label><input name="spotlight" type="checkbox" value="true" /> Mark as a spotlight product</label></div> : null}
        <label className="cms-workspace__wide">Approved image<select name="mediaAssetId"><option value="">No image</option>{media.filter((asset) => asset.status === "published" && asset.mime_type.startsWith("image/")).map((asset) => <option key={asset.id} value={asset.id}>{asset.original_name}</option>)}</select></label><label className="cms-workspace__wide">Short description<input name="summary" maxLength={500} required /></label><label className="cms-workspace__wide">Content<textarea name="body" maxLength={50000} rows={5} required /></label>
      </div><button className="button button--primary" disabled={busy} type="submit">{busy ? "Saving…" : "Save draft"}</button>
    </form>

    {editing ? <form className="cms-workspace__form" onSubmit={edit}><div className="cms-workspace__heading"><h3>Edit {editing.title}</h3><button className="cms-workspace__refresh" onClick={() => setEditing(null)} type="button">Cancel</button></div><div className="cms-workspace__fields"><label>Title<input defaultValue={editing.title} maxLength={160} name="title" required /></label><label>URL slug<input defaultValue={editing.slug} maxLength={100} name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label><label className="cms-workspace__wide">Category<input defaultValue={typeof editing.content_data.category === "string" ? editing.content_data.category : ""} maxLength={80} name="category" /></label>{editing.content_type === "product" ? <div className="cms-workspace__wide cms-workspace__product-flags"><label><input defaultChecked={editing.content_data.pinned === true} name="pinned" type="checkbox" value="true" /> Pin near the top of product listings</label><label><input defaultChecked={editing.content_data.spotlight === true} name="spotlight" type="checkbox" value="true" /> Mark as a spotlight product</label></div> : null}<label className="cms-workspace__wide">Approved image<select defaultValue={editing.content_data.media_asset_id ?? ""} name="mediaAssetId"><option value="">No image</option>{media.filter((asset) => asset.status === "published" && asset.mime_type.startsWith("image/")).map((asset) => <option key={asset.id} value={asset.id}>{asset.original_name}</option>)}</select></label><label className="cms-workspace__wide">Short description<input defaultValue={editing.summary} maxLength={500} name="summary" required /></label><label className="cms-workspace__wide">Content<textarea defaultValue={editing.content_data.body ?? ""} maxLength={50000} name="body" rows={5} required /></label></div><button className="button button--primary" disabled={busy} type="submit">Save changes</button></form> : null}
    {message ? <p className="cms-workspace__message" role="status">{message}</p> : null}
    <div className="cms-workspace__list-heading cms-workspace__list-heading--recent"><div><h3>Recent content</h3><p className="cms-workspace__section-help">Check each status for its next step. Published items are live; drafts are visible only in this workspace.</p></div><span>{items.length} items</span></div>
    {loading ? <p>Loading content…</p> : items.length ? <ul className="cms-workspace__items">{items.map((item) => {
      const canEdit = role !== "content_editor" || (item.created_by === userId && (item.status === "draft" || item.status === "in_review"));
      return <li className="cms-workspace__item" key={item.id}><div className="cms-workspace__item-main"><span className={`cms-workspace__badge cms-workspace__badge--${item.status}`}>{statusLabels[item.status]}</span><span className="cms-workspace__type">{typeLabels[item.content_type]}</span><h4>{item.title}</h4><p>{item.summary}</p><small>{statusGuidance[item.status]}</small><small>/{item.slug} · Updated {new Date(item.updated_at).toLocaleDateString()}</small></div><div className="cms-workspace__actions">
        {canEdit && <button disabled={busy} onClick={() => setEditing(item)} type="button">Edit</button>}
        {item.status === "draft" && canEdit && <button disabled={busy} onClick={() => void act(item, "submit")} type="button">Submit for review</button>}
        {item.status === "archived" && role !== "content_editor" && <button disabled={busy} onClick={() => void act(item, "save_draft")} type="button">Restore draft</button>}
        {item.status === "in_review" && role !== "content_editor" && <><button disabled={busy} onClick={() => void act(item, "return_to_draft")} type="button">Return to editor</button><label className="cms-workspace__schedule">Publish time <input id={`publish-at-${item.id}`} type="datetime-local" /></label><span className="cms-workspace__workflow-note">Leave blank to publish now; choose a future time to schedule.</span><button disabled={busy} onClick={() => void act(item, "publish")} type="button">Approve &amp; publish</button></>}
        {item.status === "published" && <a className="cms-workspace__view-live" href={`/${item.content_type === "bulletin" ? "bulletin" : "products"}/${item.slug}`} rel="noreferrer" target="_blank">View live page (opens in new tab)</a>}
        {item.status === "published" && role !== "content_editor" && <><label className="cms-workspace__schedule">Unpublish time <input id={`unpublish-at-${item.id}`} type="datetime-local" /></label><span className="cms-workspace__workflow-note">Choose a future time to unpublish automatically.</span><button disabled={busy} onClick={() => void act(item, "schedule_unpublish")} type="button">Schedule unpublish</button><button disabled={busy} onClick={() => void act(item, "archive")} type="button">Archive now</button></>}
        {(role === "super_admin" || role === "administrator") && <button className="cms-workspace__danger" disabled={busy} onClick={() => void deleteItem(item)} type="button">Delete permanently</button>}
      </div></li>;
    })}</ul> : <p className="cms-workspace__empty">No CMS records yet. Start with a draft above.</p>}
      </section>;
}
