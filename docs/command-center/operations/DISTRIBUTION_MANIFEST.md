# MLN DISTRIBUTION & OWNERSHIP MANIFEST

## 1. Software Delivery Structure
| Layer | Location / Artifact | In Public Git? | Ownership & Handling |
| --- | --- | --- | --- |
| **A. Application Source & Runtime** | `src/` (templates/components), `studio/`, `scripts/`, `tests/`, `package.json`, `package-lock.json`, `Launch Content Studio.cmd` | **Yes** | Corporate software codebase (`mln-public-website@0.1.0`). |
| **B. Company Content & Approved Media** | `src/content/approved.json`, `public/images/`, `public/videos/`, `public/media/` (approved only) | **Approved baseline only** | Company-owned intellectual property; unpublished drafts/artwork stay outside public commits until owner sign-off. |
| **C. Private ATLAS Operational State** | `.atlas/` (`config.json`, `draft.json`, `draft-checkpoints/`, `schedules/`, `production/state.json`, `trash/`) | **NEVER** | Local workstation-only private state; excluded by `.gitignore` and `check-static-export.mjs`. |
| **D. Encrypted Backup Packages** | `atlas-backup-<timestamp>-<id>.atlas` | **NEVER** | AES-GCM encrypted archive containing source + private `.atlas/` state (excluding private signing keys and `.atlas/trash/`). Store off-workstation; keep passphrase in separate password manager. |
| **E. Signing-Key Custody Records** | `.atlas/production/keys/workstation-ed25519.{key,pub}.pem`, `rotation-history.json` | **NEVER** | Workstation-local Ed25519 private key excluded from encrypted backups (`SEC-01`); record public key fingerprint separately in custody log. |
| **F. Generated Public Release Artifacts** | `out/` (17 HTML pages, 193 files, `_headers`, `robots.txt`, `sitemap.xml`, `404.html`) | **NEVER** | Reproducible build output (`npm run build:preview` or authorized `npm run build:release`). |
| **G. Operator & Admin Documentation** | `docs/command-center/operations/`, `docs/atlas/` | **Yes (sanitized)** | Must never contain personal paths, credentials, backup passphrases, or unpublished confidential corporate material. |

## 2. Public Repository Governance Notes
- `benimarushinmon1217-dev/MLN` is currently **PUBLIC**. Pre-PR confidentiality screening (`CONTRIBUTING.md`) prevents private `.atlas/` data, credentials, and owner-pending company assets (`PROTECTED_BASELINE.json`) from entering Git.
- Repository visibility, software licensing, and formal IP transfer agreements are company legal/governance decisions awaiting owner review; do not alter repository visibility without explicit owner authorization.
- **Integrity Verification:** Verify source handover packages (`atlas-handover-*.tar.gz`) and encrypted backups (`atlas-backup-*.atlas`) using `node studio/recovery.mjs verify <archive-path>` before relying on them.
