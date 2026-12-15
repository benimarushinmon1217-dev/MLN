# ATLAS Production Publishing Guide (For MLN Staff)

This guide explains how publishing works during MLN's **Pre-Launch Holding Period** and how Content Studio separates everyday drafts from going live online.

---

## 1. Pre-Launch Holding Mode (Current State)

When you open **Review & publish** (`#publishing`), Studio shows a calm blue banner:

> **"Pre-launch holding mode active — Online publishing has not been activated. You can continue managing and preparing website content locally."**

This is completely normal. You do **not** need a domain, web hosting account, or internet connection to:
- Add or update products, services, news, downloads, and pages
- Upload images, PDFs, or videos
- Preview the whole website safely on your own computer (`127.0.0.1`)
- Create local backups and verified release snapshots

---

## 2. Understanding the 6 Publication Stages

Studio tracks each stage separately so you never accidentally push unfinished work online:

| Stage | What It Means | Where You Are |
| --- | --- | --- |
| **1. Saved locally** | Your latest edits are autosaved privately in Content Studio on this computer. | Any editor / **Drafts** |
| **2. Approved locally** | The local approved website file (`approved.json`) passes all required field checks. | **Review & publish** |
| **3. Prepared for publication** | Studio built a locked, tamper-checked snapshot (`rc-...`) of your approved site. | **Prepare verified local candidate** |
| **4. Verified locally** | Every file, page link, and hosting limit check passed on this computer. | Automatic after step 3 |
| **5. Published online** | *Not activated yet.* Requires future company domain, hosting setup, and owner sign-off. | Future launch (Mission 015/016) |
| **6. Verified online** | *Not activated yet.* Confirms the live `.com` website serves the exact approved snapshot. | Future launch (Mission 015/016) |

---

## 3. Applying Changes Locally vs. Live Website

- **Apply ready changes locally (`localhost:3000`):** Copies items you marked **Ready for review** into this computer's approved website file after taking a local backup. Nothing leaves your computer.
- **Prepare verified local candidate:** Packages the approved website into an unchangeable snapshot ready for future hosting upload and checks Cloudflare free-tier compatibility.
- **Publish online (Not activated):** Intentionally disabled until a company owner activates external hosting in a future launch mission. The screen lists exact missing prerequisites transparently.

---

## 4. Safe Simulation Testing (For Training & Checks)

Inside **Review & publish**, administrators can open **Local publication simulation (Testing only — never publishes online)**:
1. Prepare a verified local candidate first.
2. Open the simulation disclosure and pick a test scenario (for example, *Successful simulated publish & verification* or failure cases).
3. Click **Run simulated deployment** and type `SIMULATE DEPLOY`.
4. To test restoring a prior version locally without touching your current drafts, click **Simulate rollback** and type `SIMULATE ROLLBACK`.

Simulation results are tagged `[Simulation]`, stay isolated from real website history, and never contact external servers.

---

## 5. What To Do If Something Goes Wrong

- **Warning says candidate is "Stale — rebuild needed":** You updated approved content after creating that snapshot. Click **Prepare verified local candidate** again to build a fresh snapshot.
- **Validation errors appear:** Complete the missing required fields highlighted in yellow/red in the editor first.
- **Mistake in a recent edit:** Go to **Drafts & unfinished work** to restore a timestamped autosave.
