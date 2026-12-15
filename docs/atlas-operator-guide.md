# MLN Content Studio — Employee Operator Guide (ATLAS 2.0)

Welcome to **MLN Content Studio**, the private desktop workspace for updating Modern Life Network's website. You do **not** need programming, Git, or technical skills to use Studio safely.

---

## 1. Golden Rules Before You Start

1. **Everything here is private first:** Typing in Studio saves only to your private draft on this computer. It never changes the live public website immediately.
2. **Watch the top status pill:** The badge in the top bar always tells you if edits are **All changes saved locally**, **Unsaved changes**, **Saving…**, or **Save failed**.
3. **Follow the 5-step bar:** Almost every screen shows where you are in the update workflow:
   **1. Edit → 2. Save draft → 3. Preview → 4. Review & approve → 5. Prepare release**.
4. **Always safe to undo:** Every save automatically keeps up to 12 timestamped autosave checkpoints.

---

## 2. Starting & Signing In

1. Open the MLN project folder and run `npm run studio`.
2. Studio opens your browser to a private local address (`127.0.0.1`) and signs you in automatically.
3. On your first visit, **Studio overview** shows a **Welcome** checklist and **Recommended next steps** telling you what needs attention. Click **Dismiss guide** anytime, or click **Show getting-started guide** in the header to bring it back.
4. Click **Dark mode / Light mode** in the top bar anytime to switch screen brightness.

---

## 3. Navigation at a Glance

Your left sidebar keeps everyday work clearly organized:
- **Workspace:** `Overview`, `Drafts & unfinished work`, `Preview website`, `Review & publish`
- **Manage website:** `Products`, `Services`, `News & announcements`, `Media library`, `Downloads`, `Pages & company info`
- **Help:** `Help center`

> **Tip:** Technical administrator tools (`Release readiness`, `Media cleanup & recovery`, `Scheduled updates`, `Backups & restore`, `Draft sync`, `Marketing assets`, `Reports`, `Workstation settings`, `System checks`) stay neatly tucked inside **Show advanced tools** at the bottom of the sidebar until needed.

---

## 4. Common Daily Tasks

### Add or Edit a Product, Service, News Item, or Download
1. Choose **Products**, **Services**, **News & announcements**, or **Downloads** in the left menu.
2. Select an existing item on the left (or use **Search records** / the **status dropdown** to filter), or click **New product** / **Duplicate selected** at the top right.
3. Fill in section **1. Basic information** (required fields say `(required)` cleanly).
   - For Products, typing **Category** (for example, *Motor Run*) automatically fills the URL-friendly category slug for you, and the **Live preview** panel on the right updates as you type.
4. Open extra sections (`2. Descriptions & applications`, `3. Specifications`, `4. Gallery & videos`, etc.) only if needed.
5. Watch the yellow warning banner if any required fields still need attention.
6. When finished, click **Mark ready for review** in the bottom **What happens next** bar (or switch **Review status** to **Ready for review**).

### Upload & Attach Photos, PDFs, or Videos
1. Open **Media library** (`#media`).
2. Under **Upload a new file**, choose your file (JPG, PNG, WebP, AVIF, PDF, or MP4 under 25 MB) and write a plain **Description for accessibility (alt text)** so screen readers can describe it.
3. Click **Upload to private library** — the button shows `"Uploading…"` until finished.
4. Browse uploaded and website files using Search, filter buttons (`Images`, `PDFs`, `Videos`, `Used on site`, `Unused`), and **Grid view / List view**.
5. Click **Copy path** on any asset — or even simpler, open a Product or News editor and click **Choose from image library** inside the image field to select thumbnails visually without typing paths.

### Update Homepage, About, Contact Details, or Menu
1. Open **Pages & company info** (`#website`).
2. Choose **Company profile**, **Homepage**, **About page**, **Contact details**, or **Navigation menu** on the left, edit fields cleanly, and mark **Ready for review** when done.

---

## 5. Previewing & Applying Updates

### Preview Privately Before Review
1. Click **Preview website** (`#preview`) or the **Preview site** button in the top bar.
2. Click **Preview my changes**. Studio builds a temporary local copy (`127.0.0.1`) showing your edits without touching the live site.
3. Switch between **Desktop** and **Mobile** screen sizes or open the preview in a full browser tab.

### Local Update vs. Public Release
1. Open **Review & publish** (`#publishing`).
2. **Section 1 (Still in private drafts)** reminds you of any edited items not yet marked *Ready for review*.
3. **Section 2 (Apply ready changes locally)** updates the approved file on *this computer* (`localhost:3000`) after saving a local backup — nothing is sent online.
4. **Section 3 (Prepare a release snapshot)** and **Release readiness** prepare packages for authorized MLN owner sign-off and public publication.

---

## 6. Recovering From Mistakes

- **Undo recent edits:** Open **Drafts & unfinished work** (`#drafts`) in the left sidebar. Look under **Recent autosaves (recovery)**, find the timestamp from before your mistake, click **Restore this save**, and type `RESTORE DRAFT`.
- **Restore removed files:** Administrators can open **Show advanced tools → Media cleanup & recovery** to inspect unused files, quarantine safely into `.atlas/trash/`, or click **Restore batch** to bring files back without overwriting anything.
- **Full backup:** Administrators can open **Show advanced tools → Backups & restore** to create or restore passphrase-encrypted workstation archives.

---

## 7. Quick Troubleshooting

| Situation | What to Do |
| --- | --- |
| **Save pill says "Save failed — edits still open"** | Keep the tab open (your text is still safe in the form). Check that the Studio terminal is still running (`npm run studio`), or click **Save draft now**. |
| **"This Studio tab is newer than its running server"** | Close the old Studio terminal (`Ctrl+C`), re-run `npm run studio`, and use the new tab opened by the launcher. |
| **Apply ready changes button is disabled** | Check the red list under **Complete these fields before applying**, or verify at least one changed item is set to **Ready for review**. |
| **Unsure how a workflow works** | Open **Help center** (`#help`) in the left sidebar anytime. |
