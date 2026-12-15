# MLN Staff Training Guide & Competency Checklists

**Audience:** Corporate onboarding leads, Content Operators, Content Reviewers, and Technical Administrators.  
**Training Environment Requirement:** **ALL hands-on training MUST run against an isolated synthetic state directory (`MLN_ATLAS_STATE`) or isolated copy—NEVER against live approved company content.**

> **Honesty Note:** During Mission 027, an agent-led simulated operator walkthrough verified these procedures against a live isolated ATLAS Content Studio instance using synthetic fixtures. **Real human corporate staff training and certification remain pending company onboarding.**

---

## Session A — Non-Technical Content Operator Fundamentals (45 Minutes)
**Target Role:** Content Operator  
**Reference Docs:** [QUICK_START.md](./QUICK_START.md), [CONTENT_OPERATOR_MANUAL.md](./CONTENT_OPERATOR_MANUAL.md)
1. **Concept Check (10 min):** Explain `Private workstation · Not live`, Draft vs. Approved, and Pre-Launch Holding Mode.
2. **Launch & Navigation (10 min):** Double-click `Launch Content Studio.cmd`, confirm `Workspace / Overview`, test `Dark mode` / `Light mode`, identify `All changes saved locally`.
3. **Hands-On Synthetic Edit (15 min):**
   - Open `Products` → edit a synthetic product title/summary → verify `All changes saved locally`.
   - Intentionally trigger a validation error (e.g., clear a required title or enter an invalid URL) → observe Studio's error feedback → repair the field.
   - Open `Drafts & unfinished work` → confirm the synthetic change is listed cleanly.
4. **Preview & Safe Shutdown (10 min):** Open `Preview website`, inspect desktop and phone widths, close browser tab, stop terminal with `Ctrl + C`.

## Session B — Media Preparation & Review Workflow (45 Minutes)
**Target Roles:** Content Operator, Content Reviewer  
**Reference Docs:** [MEDIA_PREPARATION_GUIDE.md](./MEDIA_PREPARATION_GUIDE.md), [CONTENT_OPERATOR_MANUAL.md](./CONTENT_OPERATOR_MANUAL.md)
1. Supported formats (`JPEG`, `PNG`, `WebP`, `MP4`, `PDF` — no `AVIF`).
2. Why `WebP` compression and replace-over-add discipline matter (reviewing the `4 MiB` aggregate image budget and `3.8%` headroom).
3. Reviewing changes in `Review & publish` and verifying factual/legal/brand accuracy before local approval.

## Session C — Technical Administrator & Continuity Operations (60 Minutes)
**Target Roles:** Technical Administrator, Backup Custodian  
**Reference Docs:** [TECHNICAL_ADMINISTRATOR_MANUAL.md](./TECHNICAL_ADMINISTRATOR_MANUAL.md), [WORKSTATION_INSTALLATION.md](./WORKSTATION_INSTALLATION.md), [BUSINESS_CONTINUITY_PLAN.md](./BUSINESS_CONTINUITY_PLAN.md)
1. Running `node studio/workstation.mjs doctor`, `npm run verify:budgets`, and `npm run verify:release -- --preview`.
2. Creating and verifying an encrypted `.atlas` backup on a non-Git folder.
3. Executing a clean-room synthetic restore drill and verifying `approved.json` + `draft.json` parity.
4. Running `npm run studio:media-audit` and reviewing [QUARANTINE_DISPOSAL_SOP.md](./QUARANTINE_DISPOSAL_SOP.md).

## Session D — Security, Key Custody & Incident Response (45 Minutes)
**Target Roles:** Technical Administrator, Security Custodian, Executive Owner  
**Reference Docs:** [SIGNING_KEY_CUSTODY.md](./SIGNING_KEY_CUSTODY.md), [INCIDENT_RESPONSE_RUNBOOKS.md](./INCIDENT_RESPONSE_RUNBOOKS.md), [RESPONSIBILITY_MATRIX.md](./RESPONSIBILITY_MATRIX.md)
1. Procedural vs. software permissions (no built-in RBAC in ATLAS; Windows account + BitLocker + NTFS `icacls` hardening).
2. Ed25519 signing-key lifecycle: why private keys are excluded from backups (`SEC-01`) and why pre-rotation candidates fail closed (`key_mismatch`).
3. Tabletop walkthrough of Runbooks #2 (port/lock conflict), #6 (corrupt draft), #8 (image budget failure), #13 (workstation loss), and #15 (accidental Git exposure).

---

## Per-Role Competency Sign-Off Checklists

### Content Operator Checklist
- [ ] Can launch and stop ATLAS safely via `Launch Content Studio.cmd` without opening duplicate windows.
- [ ] Understands `Private workstation · Not live` and never edits JSON files directly in Explorer.
- [ ] Can edit a product/service/bulletin, confirm `All changes saved locally`, and fix a validation error.
- [ ] Can build and inspect desktop & phone previews in `Preview website`.
- [ ] Knows supported media formats (`JPEG`, `PNG`, `WebP`, `MP4`, `PDF`) and when to escalate budget warnings.

### Content Reviewer Checklist
- [ ] Can inspect `Drafts & unfinished work` and verify changes in `Preview website`.
- [ ] Confirms all product specs, corporate claims, and announcements have company authorization before approval.

### Technical Administrator Checklist
- [ ] Can install Node.js 24 LTS + FFmpeg + `npm ci` on a clean Windows workstation.
- [ ] Can run and interpret `node studio/workstation.mjs doctor` and `npm run verify:release -- --preview`.
- [ ] Can create, verify, and restore an encrypted `.atlas` backup to an isolated directory.
- [ ] Can harden `.atlas/production/keys/` NTFS ACLs (`icacls`), rotate Ed25519 keys, and re-attest a candidate.
- [ ] Knows all 6 pre-disposal gates in [QUARANTINE_DISPOSAL_SOP.md](./QUARANTINE_DISPOSAL_SOP.md) and never raises performance budgets unilaterally.
