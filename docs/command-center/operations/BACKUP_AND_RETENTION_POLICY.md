# MLN Backup, Retention & Maintenance Policy

> **STATUS: PROPOSED CORPORATE POLICY — AWAITING EXECUTIVE OWNER APPROVAL**  
> This document defines a recommended 3-2-1 backup and maintenance policy for Modern Life Network Incorporated (MLN). Engineering has verified the technical backup and restore mechanics (`studio/backup.mjs`, `BUSINESS_CONTINUITY_PLAN.md`), but **company leadership must formally approve the cadence, storage locations, named custodians, and retention schedule before corporate adoption**.

---

## 1. Proposed 3-2-1 Backup Strategy
- **3 copies of data:**
  1. Primary copy on the BitLocker-encrypted MLN workstation.
  2. Local offline encrypted `.atlas` archive on a dedicated external USB SSD stored in a locked corporate cabinet.
  3. Off-site encrypted `.atlas` archive stored in a separate physical location (e.g., Executive Owner's locked off-site storage or an approved zero-cost/low-cost private cloud bucket holding *only* encrypted `.atlas` archives).
- **2 different media types:** Internal workstation NVMe/SSD + external USB SSD (and/or separate off-site storage).
- **1 off-site copy:** Protects against office fire, flood, theft, or localized ransomware.

## 2. Proposed Backup Cadence
| Trigger | Action | Custodian |
| :--- | :--- | :--- |
| **Before & after every approved content release** | Create and cryptographically verify an encrypted `.atlas` archive. | Technical Administrator / Backup Custodian |
| **Weekly (during active content editing)** | Create encrypted `.atlas` archive and copy to external USB SSD. | Backup Custodian |
| **Monthly (minimum during holding period)** | Sync latest verified encrypted archive to off-site copy and verify archive readability. | Backup Custodian |
| **Quarterly (every 90 days)** | Perform an isolated synthetic/clean-room restore drill (`BUSINESS_CONTINUITY_PLAN.md`) and log result. | Technical Administrator + Backup Custodian |

## 3. Encryption & Passphrase Custody Rules
- All `.atlas` backup archives use authenticated encryption (AEAD) with a strong passphrase (minimum 20+ random characters / 5+ random Diceware words).
- **Strict Separation Rule:** **NEVER** store the backup passphrase on the same USB drive, in the same cloud folder, or inside the MLN repository/workstation plaintext files.
- **Proposed Dual Custody:**
  - Primary passphrase stored in the company's approved password manager (with MFA).
  - Sealed physical emergency copy held by the Executive Owner / Security Custodian in a locked safe.
- Rotate the backup passphrase annually or immediately upon custodian personnel turnover.

## 4. What Backups Include vs. Exclude (Verified Scope)
- **Included:** Source code, `public/` assets, `src/content/approved.json`, `.atlas/draft-checkpoints`, `.atlas/media`, `.atlas/schedules`, `.atlas/releases`, `.atlas/draft-git`, and `.atlas/production` (metadata & candidates).
- **Excluded by design:**
  - `.atlas/production/keys/` (Ed25519 private signing key — `SEC-01`; never exported in backups).
  - `.atlas/trash/` (quarantined media; managed separately under [QUARANTINE_DISPOSAL_SOP.md](./QUARANTINE_DISPOSAL_SOP.md)).
  - `node_modules/` and `out/` (reproducible from `package-lock.json` via `npm ci` and `npm run build:preview`).

## 5. Proposed Retention & Capacity Planning
- **Current verified encrypted backup size:** `~101 MiB` (`105.8 MB` in Mission 026 synthetic drill).
- **Proposed retention:**
  - Keep the last **4 weekly** archives.
  - Keep the last **12 monthly** archives.
  - Keep **1 annual** archive for 3 years.
- **Estimated 3-year storage requirement:** `< 3 GB` total (easily fits on any standard 64–256 GB encrypted external SSD).

## 6. Secure Disposal of Expired Media
- Delete expired encrypted `.atlas` files from external storage once superseded by newer verified archives.
- When retiring a workstation or external backup drive, perform full cryptographic erasure / BitLocker key destruction or physical destruction per corporate IT policy.
