# MLN Operational Incident Response Runbooks

This document provides **19 actionable runbooks** for MLN workstation, ATLAS Content Studio, media, backup, signing-key, and future hosting incidents.  
> **Honesty Disclaimer:** Runbooks **#16, #17, #18, and #19** cover future domain, DNS, and Cloudflare Pages hosting scenarios. Because MLN is in **Pre-Launch Holding Mode** with no live hosting activated, live-provider commands in Runbooks #16–#19 are **UNTESTED IN PRODUCTION** and must be validated during a future separately authorized launch mission.

---

## Runbook 1: `Launch Content Studio.cmd` Fails to Start (Missing Node.js or Wrong Version)
- **Symptoms:** Launcher displays `[ERROR] Node.js 24 or newer is not installed` or `Detected major version: <24`.
- **Immediate safe actions:** Close the launcher window; do not download unofficial installers.
- **Actions to avoid:** Do not run Studio on Node 18/20/22; do not disable version checks.
- **Diagnostic steps:** Open PowerShell and run `where.exe node` and `node -v`.
- **Recovery procedure:** Technical Administrator installs Node.js 24 LTS (`x64`), opens a new terminal, verifies `node -v` shows `v24.x`, and relaunches `Launch Content Studio.cmd`.
- **Verification after recovery:** `node studio/workstation.mjs doctor` reports `node: "v24.x"`.
- **Escalation criteria:** Escalate to Corporate IT if Windows policy blocks Node.js installation.

## Runbook 2: Port Conflict (`EADDRINUSE`) or Second Studio Instance Already Open
- **Symptoms:** Launcher exits with code `1` and message `already in use` or `Close the other Content Studio window`.
- **Immediate safe actions:** Check the taskbar for an already-open Content Studio terminal window and use its existing browser tab.
- **Actions to avoid:** Do not force-delete `.atlas` state files while another Studio instance is running.
- **Diagnostic steps:** Check running `node.exe` processes (`Get-Process node -ErrorAction SilentlyContinue`); run `node studio/workstation.mjs doctor` and inspect `studioLockHeld`.
- **Recovery procedure:** Close the duplicate window. If another local app occupies the port, set `$env:MLN_STUDIO_PORT = "4321"` (any free port `1024–65535`) and run `node studio/server.mjs --open`.
- **Verification after recovery:** Studio binds cleanly to `http://127.0.0.1:<port>` and loads `Overview`.
- **Escalation criteria:** Escalate to Technical Administrator if port conflicts persist across reboots.

## Runbook 3: Missing `node_modules` Dependencies on Clean or Restored Workstation
- **Symptoms:** Launcher reports `[ERROR] Application dependencies are not installed in this folder`.
- **Immediate safe actions:** Stop and notify the Technical Administrator.
- **Actions to avoid:** Operators must not run `npm install` or copy `node_modules` from untrusted machines.
- **Diagnostic steps:** Confirm `package-lock.json` is present and internet access to the npm registry is available.
- **Recovery procedure:** Technical Administrator runs `npm ci` in the MLN root folder.
- **Verification after recovery:** `npm ci` exits `0`, `npm audit --omit=dev` shows `0 vulnerabilities`, and `Launch Content Studio.cmd` opens Studio.
- **Escalation criteria:** Escalate if corporate firewall/proxy blocks npm registry access.

## Runbook 4: Browser Tab Shows "This Studio tab is newer than its running server" (`STUDIO_SERVER_MISMATCH`)
- **Symptoms:** Error banner in Studio after updating MLN files while an old server process remained running.
- **Immediate safe actions:** Note any unsaved text before closing the tab.
- **Actions to avoid:** Do not keep editing in a mismatched tab.
- **Diagnostic steps:** Check for older `node studio/server.mjs` terminals still running.
- **Recovery procedure:** Stop the old terminal (`Ctrl + C`), relaunch `Launch Content Studio.cmd`, and use the newly opened tab.
- **Verification after recovery:** Top bar shows `All changes saved locally` with zero 404 errors.
- **Escalation criteria:** Escalate if the error persists after a clean restart.

## Runbook 5: Draft Validation Error Blocks Approval
- **Symptoms:** `Review & publish` or `Drafts & unfinished work` flags missing required fields, duplicate slugs, invalid dates, or unsafe URLs.
- **Immediate safe actions:** Read the specific record name and field message in Studio.
- **Actions to avoid:** Never manually edit `src/content/approved.json` or `.atlas/draft.json` in a text editor to bypass validation.
- **Diagnostic steps:** Open the flagged record in `Products`, `Services`, `News & announcements`, `Downloads`, or `Pages & company info`.
- **Recovery procedure:** Fix the invalid field (e.g., use `https://` for external links, ensure unique slug, fill required title), wait for `All changes saved locally`, and re-open `Review & publish`.
- **Verification after recovery:** `npm run validate:content` and `Drafts & unfinished work` report zero validation errors.
- **Escalation criteria:** Escalate to Technical Administrator if a valid-looking value is still rejected.

## Runbook 6: Corrupted Local Draft, Schedule, or Production Ledger (`FM-02`)
- **Symptoms:** `workstation.mjs doctor` reports `ledgerHealthy: false` or Studio fails closed on corrupt `draft.json`, `schedules/jobs.json`, or `production/state.json`.
- **Immediate safe actions:** Stop Studio immediately and copy the entire `.atlas` folder to a dated forensic backup folder before making changes.
- **Actions to avoid:** Do not overwrite `.atlas` without preserving the corrupt file for inspection.
- **Diagnostic steps:** Run `node studio/workstation.mjs doctor` and record `ledgerError`.
- **Recovery procedure:** Restore from the latest verified encrypted `.atlas` backup (or a clean local draft checkpoint under `.atlas/draft-checkpoints/`).
- **Verification after recovery:** `node studio/workstation.mjs doctor` reports `ledgerHealthy: true` and `approvedValid: true`.
- **Escalation criteria:** Escalate to Security & Backup Custodians if corruption coincides with disk errors or malware suspicion.

## Runbook 7: FFmpeg Missing or Video Re-Encoding Fails
- **Symptoms:** `workstation.mjs doctor` shows `ffmpegConfigured: false`, or MP4 upload/processing fails.
- **Immediate safe actions:** Pause video uploads; image/text editing remains unaffected.
- **Actions to avoid:** Do not upload raw unoptimized multi-hundred-MB videos directly to `public/videos/`.
- **Diagnostic steps:** Run `where.exe ffmpeg` and check `$env:ATLAS_FFMPEG`.
- **Recovery procedure:** Technical Administrator installs FFmpeg (e.g., `winget install Gyan.FFmpeg`) or sets `ATLAS_FFMPEG` to the full path of `ffmpeg.exe`, then restarts Studio.
- **Verification after recovery:** `node studio/workstation.mjs doctor` reports `ffmpegConfigured: true` and `npm test` runs with `0` skipped tests.
- **Escalation criteria:** Escalate to Corporate IT if Winget or binary installation is restricted.

## Runbook 8: Performance Budget Failure (`npm run verify:budgets` Fails — Especially 4 MiB Image Ceiling)
- **Symptoms:** `verify:budgets` fails because `images > 4,194,304 B`, `videos > 30,000,000 B`, `jsGzip > 250,000 B`, or `cssGzip > 45,000 B`.
- **Immediate safe actions:** Stop release preparation and inspect which new assets pushed the total over budget.
- **Actions to avoid:** **Never raise budget limits in `scripts/check-performance-budgets.mjs` without Executive Owner authorization.**
- **Diagnostic steps:** Run `npm run verify:budgets` and inspect largest files in `out/images/` and `out/videos/`.
- **Recovery procedure:** Re-compress newly added images to WebP (quality 78–82, max 1600px wide), remove unused duplicate images via `Media cleanup & recovery`, and rebuild (`npm run build:preview`).
- **Verification after recovery:** `npm run verify:budgets` exits `0`.
- **Escalation criteria:** If legitimate catalog growth cannot fit within `4 MiB` even after optimal WebP compression, submit a written budget-revision proposal to the Executive Owner per [MEDIA_PREPARATION_GUIDE.md](./MEDIA_PREPARATION_GUIDE.md).

## Runbook 9: Accidental Media Quarantine
- **Symptoms:** An operator or administrator quarantined a media file that is still needed.
- **Immediate safe actions:** Do **not** delete anything inside `.atlas/trash/`.
- **Actions to avoid:** Never manually move files out of `.atlas/trash/` in Windows Explorer (bypasses manifest integrity checks).
- **Diagnostic steps:** Open **Advanced tools → Media cleanup & recovery** and locate the quarantine batch.
- **Recovery procedure:** Use Studio's **Restore** action for the selected file; Studio verifies the SHA-256 digest before restoring to `public/`.
- **Verification after recovery:** `npm run studio:media-audit` shows the file as `Referenced` and `npm run build:preview` succeeds.
- **Escalation criteria:** Escalate to Technical Administrator if restore fails due to manifest/payload hash mismatch (`FM-04`).

## Runbook 10: Tampered Quarantine Payload or Corrupt Quarantine Manifest (`FM-04`)
- **Symptoms:** Studio refuses to restore a quarantined asset due to digest mismatch or unreadable manifest.
- **Immediate safe actions:** Halt restore attempts and preserve `.atlas/trash/` as evidence.
- **Actions to avoid:** Do not bypass hash checks or hand-edit quarantine manifests.
- **Diagnostic steps:** Inspect the quarantine batch manifest and compare against the latest encrypted `.atlas` backup (if the asset was previously in `public/`).
- **Recovery procedure:** Recover the original uncorrupted asset from the most recent verified backup or original company media source, then re-upload cleanly through `Media library`.
- **Verification after recovery:** `npm run verify:release -- --preview` passes with zero missing media.
- **Escalation criteria:** Escalate to Security Custodian if tampering is suspected.

## Runbook 11: Stale or Corrupt Operation Lock (`FM-01`)
- **Symptoms:** Studio reports an operation is already running or fails closed on a corrupt/truncated `operation.lock` when no Studio process is active.
- **Immediate safe actions:** Confirm no `node.exe` process is running Studio or a build.
- **Actions to avoid:** Never delete lock files while a backup, restore, or build is actively executing.
- **Diagnostic steps:** Check `Get-Process node -ErrorAction SilentlyContinue` and inspect `studioLockHeld` via `node studio/workstation.mjs doctor`.
- **Recovery procedure:** Dead-PID locks self-recover on next Studio start. For a truncated/corrupt lock after a power failure (confirmed zero active Node processes), archive the corrupt lock file and restart Studio.
- **Verification after recovery:** `workstation.mjs doctor` shows `studioLockHeld: false` when stopped, and Studio starts cleanly.
- **Escalation criteria:** Escalate to Technical Administrator if lock corruption recurs.

## Runbook 12: Encrypted Backup Creation Fails or Secret Scanner Blocks Archive
- **Symptoms:** Backup aborts with secret-scanner warning, invalid destination error, or permission error.
- **Immediate safe actions:** Read the exact error message. Never store the backup destination inside the MLN workspace or `.atlas` directory.
- **Actions to avoid:** Never disable the secret scanner or commit unencrypted `.atlas` state.
- **Diagnostic steps:** Verify destination is outside the MLN folder and check if an accidental `.env` or credential file was placed inside the workspace.
- **Recovery procedure:** Move any accidental secret file out of the workspace, choose an external destination folder (e.g., encrypted USB or external backup drive), and re-run backup.
- **Verification after recovery:** Backup archive completes and passes built-in cryptographic verification (`OK`).
- **Escalation criteria:** Escalate to Security Custodian if real credentials were exposed inside the workspace.

## Runbook 13: Total Workstation Loss (Hardware Failure, Theft, or Ransomware)
- **Symptoms:** Primary MLN workstation is destroyed, stolen, or compromised.
- **Immediate safe actions:** If stolen/compromised, assume local Ed25519 signing key is compromised and revoke/rotate any external tokens (once live hosting exists).
- **Actions to avoid:** Never restore onto an infected machine; never copy unverified files from a compromised disk.
- **Diagnostic steps:** Retrieve the latest verified off-site encrypted `.atlas` backup and separately escrowed backup passphrase.
- **Recovery procedure:** Provision a clean Windows 10/11 workstation with Node.js 24 LTS + BitLocker, follow [BUSINESS_CONTINUITY_PLAN.md](./BUSINESS_CONTINUITY_PLAN.md), run `npm ci`, verify `approved.json` and draft parity, and prepare a fresh release candidate (generating a new Ed25519 keypair).
- **Verification after recovery:** `workstation.mjs doctor` healthy, `npm run verify:release -- --preview` passes, and Studio opens with restored drafts.
- **Escalation criteria:** Mandatory Executive Owner & Security Custodian notification for theft or ransomware.

## Runbook 14: Ed25519 Signing Key Loss, Corruption, or Rotation Mismatch (`SEC-01`)
- **Symptoms:** Release verification reports `key_missing`, `key_mismatch`, or `invalid` on a release candidate.
- **Immediate safe actions:** Do **not** deploy or bypass attestation verification.
- **Actions to avoid:** Never copy a private key from an untrusted machine or disable `requireAttestation`.
- **Diagnostic steps:** Check `getWorkstationKeyStatus` / `workstation.mjs doctor` (`attestationKeyInitialized`) and inspect `.atlas/production/keys/` ACLs (`icacls`).
- **Recovery procedure:** Follow [SIGNING_KEY_CUSTODY.md](./SIGNING_KEY_CUSTODY.md): rotate or initialize the workstation keypair, harden NTFS ACLs, and prepare a fresh release candidate from the verified approved content.
- **Verification after recovery:** Fresh candidate verifies with `verified: true, status: "verified"`.
- **Escalation criteria:** Escalate to Security Custodian if unauthorized key modification is suspected.

## Runbook 15: Accidental Exposure of Private Data or Protected Files in Git
- **Symptoms:** `git status` or a PR diff shows `.atlas/`, `out/`, credentials, or owner-controlled files unexpectedly staged/pushed.
- **Immediate safe actions:** Stop immediately; do **not** merge the PR.
- **Actions to avoid:** Never force-push `main`; never silently overwrite owner files.
- **Diagnostic steps:** Run `git status --short` and `git diff --cached --name-only`. If pushed to a public branch, assume any exposed credential is compromised.
- **Recovery procedure:** Unstage locally (`git reset HEAD <file>`). If credentials were pushed to public GitHub, revoke/rotate the credentials immediately and notify the Executive Owner.
- **Verification after recovery:** Protected-file SHA-256 baseline check passes (`32/32`) and public diff contains only approved engineering changes.
- **Escalation criteria:** Immediate Executive Owner & Security Custodian escalation for any public credential or private-data leak.

## Runbook 16: Future Domain Expiration or Registrar Account Lockout *(UNTESTED IN PRODUCTION)*
- **Symptoms:** Public `.com` website stops resolving (`NXDOMAIN`) or registrar sends renewal failure notices.
- **Immediate safe actions:** Domain & Hosting Custodian logs into registrar via MFA to inspect expiration/grace-period status.
- **Actions to avoid:** Never allow a corporate `.com` domain to enter redemption/auction; never share registrar passwords in plain chat/email.
- **Diagnostic steps:** Check WHOIS/RDAP expiration date and registrar billing alerts.
- **Recovery procedure:** Renew the domain immediately using authorized corporate payment method (`PHP 600–2,000/yr` budget) and verify nameservers remain unchanged.
- **Verification after recovery:** DNS resolves to the authorized hosting target and HTTPS certificate is valid.
- **Escalation criteria:** Escalate immediately to Executive Owner if billing or account recovery is blocked.

## Runbook 17: Future Cloudflare Pages Deployment Failure or Broken Live Update *(UNTESTED IN PRODUCTION)*
- **Symptoms:** After future authorized launch, a newly published static bundle shows broken pages, 404s, or missing assets.
- **Immediate safe actions:** Stop further deployments; verify the previous good deployment ID in Cloudflare Pages.
- **Actions to avoid:** Never manually patch files on the CDN; never deploy an unverified `out/` folder.
- **Diagnostic steps:** Run `npm run verify:release` and `npm run verify:http` locally against the exported `out/` bundle.
- **Recovery procedure:** Roll back to the last known-good immutable deployment in Cloudflare Pages dashboard, fix the root cause locally in ATLAS, re-verify, and re-prepare a fresh signed candidate.
- **Verification after recovery:** Live public routes return `200 OK`, security headers match `out/_headers`, and video playback works.
- **Escalation criteria:** Escalate to Technical Administrator & Domain Custodian if rollback fails.

## Runbook 18: Future Unexpected External Deployment Detected (Unauthorized CI/CD Hook) *(UNTESTED IN PRODUCTION)*
- **Symptoms:** `gh api repos/benimarushinmon1217-dev/MLN/deployments` returns a non-empty list or an external host (e.g., Vercel/Cloudflare) publishes a preview/production URL without authorization.
- **Immediate safe actions:** Halt all pushes and merges immediately.
- **Actions to avoid:** Do not ignore preview URLs on a public repository.
- **Diagnostic steps:** Inspect GitHub Deployments API, repository Webhooks, and installed GitHub Apps.
- **Recovery procedure:** Executive Owner disconnects the unauthorized Git integration in the external provider dashboard and deletes unauthorized preview deployments.
- **Verification after recovery:** Provider confirms zero connected repositories and no new deployments occur on subsequent pushes.
- **Escalation criteria:** Mandatory immediate Executive Owner escalation.

## Runbook 19: Future Cloudflare Pages Video Streaming / HTTP Range (`206`) Playback Failure *(UNTESTED IN PRODUCTION)*
- **Symptoms:** Hero or showroom MP4 videos fail to seek or stall on Safari/iOS/mobile after future live deployment.
- **Immediate safe actions:** Confirm static fallback poster image displays cleanly and site navigation remains usable.
- **Actions to avoid:** Do not upload MP4 files exceeding Cloudflare Pages' `25 MiB` per-file ceiling.
- **Diagnostic steps:** Test `curl -I -r 0-1023 https://<approved-domain>/videos/mln-video-01-web.mp4` for `206 Partial Content`, `Accept-Ranges: bytes`, and `Content-Type: video/mp4`.
- **Recovery procedure:** Verify MP4 has `faststart` (`moov` atom at front) via FFmpeg re-encode and confirm no Cloudflare proxy/compression rule strips `Accept-Ranges`.
- **Verification after recovery:** `206 Partial Content` verified and smooth playback confirmed on physical iOS Safari, Android Chrome, and desktop browsers.
- **Escalation criteria:** Escalate to Technical Administrator & Domain/Hosting Custodian if CDN headers strip byte-range support.
