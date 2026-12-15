# MLN Annual Operational Cost Model

**Target Annual Recurring Infrastructure Budget:** **`PHP 600–2,000 / year`** (domain registration and annual renewal only).  
**Architectural Goal:** Zero mandatory recurring server, database, CMS, or SaaS subscription fees.

> **Pricing & Free-Tier Honesty Disclaimer:**  
> Exact peso amounts below are **planning estimates** subject to prevailing registrar pricing and USD/PHP exchange rates at the time of purchase. **Engineering does NOT guarantee that any third-party free hosting tier (such as Cloudflare Pages Free) will remain free or unchanged indefinitely.** Because MLN exports pure static files (`out/`), the company retains full portability to move to any static host if a provider changes terms.

---

## 1. Recurring Mandatory Infrastructure Costs
| Cost Item | Frequency | Estimated Cost (PHP) | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Corporate `.com` domain registration / renewal | Annual | `PHP 600 – 2,000 / yr` *(estimate; pending registrar quote)* | **Pending Owner Purchase** | Core recurring expense; enable auto-renew + calendar alerts 60/30/14 days before expiry. |
| Static website hosting (e.g., Cloudflare Pages Free tier) | Annual | `PHP 0 / yr` *(subject to provider terms)* | **Pending Owner Approval** | Not guaranteed free forever; static `out/` is portable across hosts (Cloudflare Pages, GitHub Pages, Netlify, S3/R2, etc.). |
| **Total Target Mandatory Recurring Cash Outlay** | **Annual** | **`PHP 600 – 2,000 / yr`** | **Within Target** | Achieves domain-only recurring infrastructure goal. |

## 2. One-Time & Equipment Costs (Usually Existing Corporate Assets)
| Item | Typical Cost Basis | Notes |
| :--- | :--- | :--- |
| Windows 10/11 64-bit corporate workstation | Existing company PC (`PHP 0` incremental) | Requires BitLocker, Node.js 24 LTS (free), FFmpeg (free), Chromium/Edge (free). |
| Dedicated external USB SSD for 3-2-1 backups | `PHP 1,500 – 3,500` one-time *(estimate)* | 256 GB+ encrypted external drive for local offline `.atlas` backups. |
| Second off-site USB drive (or encrypted cloud storage) | `PHP 1,500 – 3,500` one-time *(estimate)* | Satisfies off-site 3-2-1 backup requirement without recurring SaaS fees. |

## 3. Ongoing Internal Labor & Maintenance Costs (Non-Cash / Staff Time)
| Activity | Cadence | Estimated Effort | Role |
| :--- | :--- | :--- | :--- |
| Routine content updates & local previews | As needed | `15 – 60 min / update` | Content Operator |
| Encrypted backup creation & off-site copy | Weekly / per release | `10 – 15 min` | Backup Custodian |
| Quarterly disaster-recovery restore drill | Quarterly | `30 – 45 min` | Technical Administrator |
| Node.js LTS & dependency security check (`npm audit`) | Quarterly | `30 – 60 min` | Technical Administrator |
| Annual domain renewal & MFA recovery audit | Annual | `20 min` | Domain & Hosting Custodian |

## 4. Optional & Potential Future Costs (Not Currently Required)
- **Paid static hosting tier** (only if future traffic/bandwidth or provider policy changes exceed free-tier allowances): `~PHP 1,200 – 1,500 / month` *(unverified estimate; not needed today)*.
- **Corporate email hosting** (if MLN later adds custom `@domain.com` mailboxes): separate corporate IT budget; not required by the static showroom (inquiries route via official Facebook / phone / email links).
- **Emergency external IT/developer support** (if major Next.js/Node.js breaking upgrades occur in future years): ad-hoc project engagement; mitigated by clean documentation and zero-backend simplicity.

## 5. Domain Renewal, MFA & Account-Recovery Controls
To prevent catastrophic domain loss:
1. Register the domain strictly under **Modern Life Network Incorporated's** corporate ownership—never under an individual contractor's personal email.
2. Enable **hardware/app Multi-Factor Authentication (MFA)** on both the registrar and future hosting accounts.
3. Store MFA recovery codes in the Executive Owner's sealed emergency custody alongside the backup passphrase.
4. Maintain two verified corporate recovery email addresses and set annual renewal reminders at **60, 30, and 14 days** prior to expiration.
