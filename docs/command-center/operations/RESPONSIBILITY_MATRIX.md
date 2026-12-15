# MLN Corporate Responsibility Matrix

> **Critical Architectural Boundary — Procedural Roles vs. Software Permissions:**  
> ATLAS Content Studio is a **local-first, single-workstation application with NO built-in multi-user authentication or Role-Based Access Control (RBAC)**. Anyone with access to the unlocked Windows account on the MLN workstation can open Studio and run local operations. Therefore, the roles below are **corporate procedural roles** enforced through Windows user accounts, workstation physical security, BitLocker disk encryption, backup password custody, and written company approvals—not software-enforced user logins.

*(Note: Individual employee names are intentionally omitted. Company leadership assigns named personnel upon handover.)*

## 1. Role Definitions

| Role | Primary Mandate | Workstation / Account Access |
| :--- | :--- | :--- |
| **1. Executive Owner / Company Approver** | Final corporate authority for official website claims, public launch, domain/DNS purchase, hosting activation, policy approval, and disposal of quarantined assets (`TD-02`). | Approval authority; holds copy of backup passphrase & registrar recovery access. |
| **2. Content Operator** | Everyday editing of products, services, news, downloads, media uploads, and local draft previews using standard ATLAS Content Studio views. | Standard Windows user account on MLN workstation; no admin/hosting credentials. |
| **3. Content Reviewer / Brand Approver** | Verifies factual accuracy, product specifications, legal/SEC claims, brand consistency, and visual quality in local preview before approval. | Reviews local preview or handover export; signs off before `Review & publish`. |
| **4. Technical Administrator (Corporate IT)** | Installs/updates Node.js 24 LTS & FFmpeg, runs `npm ci`, `workstation.mjs doctor`, verification suites, encrypted backups, restores, and key rotation. | Dedicated IT/admin access to workstation and Git repository; no unilateral publish authority. |
| **5. Security & Key Custodian** | Oversees workstation encryption (BitLocker), Windows NTFS ACL hardening on `.atlas/production/keys/`, backup passphrase escrow, and incident escalation. | Holds escrow of backup passphrase (separate from backup media); audits key custody. |
| **6. Domain & Hosting Custodian** | Manages future `.com` domain registrar account, MFA, annual domain renewal (`PHP 600–2,000/yr`), and (only when authorized) Cloudflare Pages project settings. | Registrar & future Cloudflare account owner with hardware/app MFA; separate from Content Operator. |
| **7. Backup & Continuity Custodian** | Executes scheduled 3-2-1 off-site backup copies, logs quarterly restore drills, and verifies backup archive integrity without storing passphrases alongside archives. | Access to offline/off-site encrypted `.atlas` archives only (no passphrase unless dual-custody recovery). |
| **8. Independent Auditor / External Reviewer** | Periodic independent engineering, security, and operational audit (e.g., Missions 028–029). | Read-only repository/artifact access; no production mutation authority. |

## 2. RACI Matrix (`R` = Responsible, `A` = Accountable, `C` = Consulted, `I` = Informed)

| Operational Activity | Executive Owner | Content Operator | Content Reviewer | Tech Admin | Security Custodian | Domain/Hosting Custodian | Backup Custodian |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Daily draft editing & media uploads | I | **R** | C | I | I | I | I |
| Local draft preview & validation checks | I | **R** | C | I | I | I | I |
| Official company content & claim approval | **A** | C | **R** | I | I | I | I |
| Local approval in `Review & publish` | **A** | **R** | C | I | I | I | I |
| Workstation setup (`Node 24`, `FFmpeg`, `npm ci`) | I | I | I | **R/A** | C | I | I |
| Encrypted `.atlas` backup creation | I | C | I | **R** | I | I | **A** |
| Off-site 3-2-1 backup copy & quarterly restore drill | I | I | I | **R** | C | I | **A** |
| Backup passphrase custody & rotation | **A** | I | I | C | **R** | I | I |
| Ed25519 signing-key rotation & NTFS ACL hardening | **A** | I | I | **R** | **R** | I | I |
| Media quarantine (`Media cleanup & recovery`) | I | C | C | **R/A** | I | I | I |
| Permanent disposal of quarantined files (`TD-02`) | **A** | I | C | **R** | C | I | I |
| Performance budget revision proposals | **A** | C | C | **R** | I | I | I |
| Domain registration, DNS, & annual renewal | **A** | I | I | C | C | **R** | I |
| Exiting Pre-Launch Holding Mode / Production Launch | **A** | I | C | **R** | C | **R** | I |
| Security or data-loss incident response | **A** | I | I | **R** | **R** | C | C |

## 3. Actions Requiring Explicit Company / Owner Authorization
The following actions **must never** be performed unilaterally by an operator, administrator, or automated agent:
1. Exiting Pre-Launch Holding Mode (`productionEnabled: true`) or deploying to any public URL.
2. Purchasing, renewing, or transferring a domain name or modifying DNS records.
3. Publishing unverified corporate claims, product specifications, testimonials, or executive photos.
4. Permanently deleting quarantined assets under `.atlas/trash/` (including `TD-02`).
5. Modifying performance budget ceilings or adding paid recurring services.
6. Changing GitHub repository visibility, branch protection, or external CI/CD integrations.
