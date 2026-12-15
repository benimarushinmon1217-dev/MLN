# ATLAS Content Studio — Content Operator Manual

**Audience:** Non-technical corporate content operators  
**Scope:** Everyday content editing, media management, local previewing, and review workflows in ATLAS Content Studio.  
**UI Alignment:** All labels below match the verified ATLAS 2.0 interface (`MLN Content Studio`).

---

## 1. What ATLAS Content Studio Is (and Is Not)
- ATLAS Content Studio is a **private, local-only** workspace running on `127.0.0.1` (your computer only).
- The bottom-left indicator always reminds you: **`Private workstation · Not live`**.
- Saving changes in Studio writes to your local draft on this computer. It **never** uploads to the internet automatically.
- While MLN is in **Pre-Launch Holding Mode**, even approving changes in **`Review & publish`** updates only the local approved file (`src/content/approved.json`).

## 2. Starting and Stopping Safely
1. Open the MLN installation folder and double-click **`Launch Content Studio.cmd`**.
2. Keep the black terminal window open while you work.
3. Your browser opens automatically to **`Workspace / Overview`**.
4. **Never open two Studio windows for the same folder.** If a second launch shows a lock or port conflict message, close the extra window and return to the original tab.
5. To stop when done: verify the top-right status pill says **`All changes saved locally`**, close the browser tab, and press **`Ctrl + C`** in the terminal window (or close the terminal window).

## 3. Navigating the Workspace
- **Top bar:**
  - Location breadcrumb (e.g., `Workspace / Overview`)
  - Save status pill (`All changes saved locally`)
  - **`Dark mode`** / **`Light mode`** toggle
  - **`Preview site`** shortcut
  - **`Review & publish`** shortcut
- **Left sidebar (`Menu`):**
  - **Workspace:** `Overview`, `Drafts & unfinished work`, `Preview website`, `Review & publish`
  - **Manage website:** `Products`, `Services`, `News & announcements`, `Media library`, `Downloads`, `Pages & company info`
  - **Help:** `Help center`
- **Advanced tools (`Show advanced tools` button at bottom of sidebar):** Hidden by default for everyday operators. Only click **`Show advanced tools`** when specifically instructed by your Technical Administrator (`Release readiness`, `Media cleanup & recovery`, `Scheduled updates`, `Backups & restore`, `Draft sync`, `Marketing assets`, `Reports`, `Workstation settings`, `System checks`).

## 4. Understanding Drafts vs. Approved Content
- **Draft:** Your working copy where you edit text, add products, or upload images.
- **Approved:** The reviewed, clean corporate content used to build the public website.
- Open **`Drafts & unfinished work`** at any time to see every record that differs between your local draft and the approved baseline.

## 5. Saving and Verifying Changes
- Studio autosaves your edits to the local draft shortly after you stop typing.
- Always watch the top-right pill until it reads **`All changes saved locally`** before navigating away or closing Studio.
- If a validation error appears (for example, an empty required title or invalid URL format), fix the highlighted field—invalid records cannot be approved until resolved.

## 6. Editing Products (`Products`)
1. Click **`Products`** under **Manage website**.
2. Select an existing product (for example, *Synthetic Sample Protector* in training) or click **Add** to create a new draft product.
3. Update the name, summary, category, specifications, or variants.
4. Confirm **`All changes saved locally`**.
5. Do not invent technical specifications or certifications; only enter company-verified numbers.

## 7. Editing Services (`Services`)
1. Click **`Services`** under **Manage website**.
2. Select a service card, edit its title, description, or highlights, and wait for **`All changes saved locally`**.

## 8. Posting News & Announcements (`News & announcements`)
1. Click **`News & announcements`** under **Manage website**.
2. Select an existing bulletin or create a new draft bulletin.
3. Set the publication status, date window, and whether it is featured.
4. Clearly label any unapproved sample or placeholder announcements as drafts—never approve sample text for public release.

## 9. Managing Downloads (`Downloads`)
1. Click **`Downloads`** under **Manage website**.
2. Associate clean, non-interactive PDF brochures or specification sheets with products or general resources.
3. Ensure every downloadable file has a clear title and description.

## 10. Updating Company Info & Page Headings (`Pages & company info`)
1. Click **`Pages & company info`** under **Manage website**.
2. Choose the section to edit:
   - `company` — Name, tagline, phone, email, address, and official social links.
   - `aboutPage` — Corporate story shown on `/about/`.
   - `contactPage` — Inquiry guidance and office details on `/contact/`.
   - `homepage`, `productsPage`, `servicesPage`, `bulletinPage` — Section headings and intros.
   - `settings` & `navigation` — Site-wide defaults and primary menu labels.

## 11. Uploading and Replacing Media (`Media library`)
1. Click **`Media library`** under **Manage website**.
2. Supported formats: **`JPEG`**, **`PNG`**, **`WebP`**, **`MP4`**, and **`PDF`** (AVIF is **not** supported).
3. Before uploading images or videos, follow [MEDIA_PREPARATION_GUIDE.md](./MEDIA_PREPARATION_GUIDE.md) to keep file sizes within the site's performance budget.
4. Prefer **replacing** an obsolete image rather than accumulating unused duplicates.

## 12. Previewing Your Changes (`Preview website`)
1. Click **`Preview site`** in the top bar (or **`Preview website`** in the sidebar).
2. Build a **local draft preview** to see your unpublished edits, or an **approved-content preview** to see the current approved site.
3. Switch between desktop and phone preview widths and click through key pages (`/`, `/products/`, `/services/`, `/bulletin/`, `/contact/`) to verify layout, text wrapping, and images.

## 13. Checking Validation & Fixing Errors
- If Studio flags a missing required field, duplicate slug, broken internal link, or unsupported URL scheme (only `https://`, `http://`, `mailto:`, `tel:`, or `/` paths are allowed), correct the field in the editor and re-check **`Drafts & unfinished work`**.

## 14. Reviewing and Approving Changes (`Review & publish`)
1. Click **`Review & publish`** in the top bar or sidebar.
2. Confirm that the Content Reviewer / Executive Owner has approved every modified record.
3. Follow the on-screen review checklist to approve selected draft records into the local approved baseline.
4. Remember: approving in Pre-Launch Holding Mode **does not push anything to the live internet**.

## 15. Working with Scheduled Updates (`Advanced tools` → `Scheduled updates`)
- Scheduled updates pin a specific draft revision for a future local date/time.
- Only use **`Scheduled updates`** if instructed by your Technical Administrator, and remember that schedules execute locally when the workstation scheduler runs (`npm run studio:schedule`).

## 16. Media Cleanup & Recovery (`Advanced tools` → `Media cleanup & recovery`)
- Everyday operators should **not** delete or quarantine media unilaterally.
- If you suspect unused images are taking up space, notify your Technical Administrator so they can run an audit and follow [QUARANTINE_DISPOSAL_SOP.md](./QUARANTINE_DISPOSAL_SOP.md).

## 17. When Something Looks Wrong
- **Do not panic and do not manually edit JSON files in Windows Explorer.**
- Take a screenshot of the message shown in Studio or the terminal window.
- Note which page you were editing and contact your Technical Administrator (who will follow [INCIDENT_RESPONSE_RUNBOOKS.md](./INCIDENT_RESPONSE_RUNBOOKS.md)).

## 18. Built-In Help (`Help center`)
- Click **`Help center`** in the left sidebar at any time for quick in-app guidance.
