# MLN Public Website — Deployment Readiness (2026-12-05)

## Sprint 3 checkpoint (2026-12-06)

The current CEO review target remains the protected Sprint 2 Preview until main Preview access and runtime isolation are confirmed. The Sprint 3 branch deployment is Vercel **Ready** in the **Preview** environment at commit `0e875fac3b02a43d07ce843880774934982f8e89`; its stable branch URL is [here](https://mln-public-website-review-git-codex-sprint-3-ba4b92-helios-1217.vercel.app/). Remote `main` is `abc9e23d488dc6ae8cda6ed0349157e3f2834b58`; remote `release/production` remains `4234408505b13b161b87b924c87cabc1c6248c32`. No production deployment, promotion, Supabase write, or environment change occurred.

The connected Supabase read-only project lookup confirmed the development project is active but does not expose Authentication URL Configuration or prove the Preview server’s effective database host. Owner-confirmed Vercel variables are configuration evidence only. Keep runtime isolation and main Preview callback verification open. The inquiry form remains inactive and now visibly disables its controls until service and approved notice are both ready. Production launch remains unapproved; use the [Sprint 3 owner action register](./OWNER-ACTIONS-ON-RETURN.md) and [final handoff](./sprint-3-final-handoff.md).

**Status:** Preview review is possible; production launch is not ready or authorized.

## Final acceptance snapshot (2026-12-05)

Current branch `codex/sprint-2-readiness` was at `9e94461e0123a6e2ba5df17c0314cfb02d115c60` before the acceptance test and documentation changes. PR #2 remains open and draft; GitHub reports Vercel success for that commit. Current Preview auth/public rendering and sampled responsive/theme checks passed. Fresh lint, TypeScript, 19/19 tests, production build, and high-threshold npm audit (0 vulnerabilities) passed.

Preview environment isolation is **PARTIAL**: MLN’s latest recorded manual confirmation says Preview targets development Supabase `gmyjoupodijucedxhfgs` and excludes production `kzeihwfkefdsalimbrkq`; direct runtime server association is not independently verified. Production-mode HTTP/ISR, lower-role live access, Lighthouse and formal accessibility checks remain outstanding. The local production server started but its loopback request timed out. No production, hosted data, staff, email, DNS, or member-system change was made during this acceptance pass.

Production launch is **not ready**. Use [final acceptance report](./final-acceptance-report.md), [CEO demo guide](./ceo-demo-guide.md), and [management approval checklist](./management-approval-checklist.md) for current findings and gates.

## Historical release-candidate checkpoint (superseded by final acceptance snapshot)

- Branch `codex/sprint-2-readiness` is pushed at `af826b2ce11614f1d2e59b44806d0904687d1569`; draft [PR #2](https://github.com/benimarushinmon1217-dev/MLN/pull/2) targets `main`. It has not been merged.
- Fresh lint, TypeScript, 10/10 tests, `npm audit --audit-level=high` (0 findings), and `git diff --check` passed. The production build passed with a temporary reserved HTTPS origin; its isolated runtime did not accept connections, so production-mode ISR response behavior remains unverified.
- The exact approved synthetic development bulletin and two media files/metadata were permanently deleted and verified absent. Their audit records remain; unrelated archived content and media were preserved.
- A current browser sample verified homepage rendering, theme switching, mobile navigation, headings, and image alternatives. It was an authenticated session; formal accessibility/performance scores are not available. Prior CMS lifecycle and responsive results remain in `qa-report.md`.
- GitHub reports `Vercel: success` (“Deployment has completed”) for the exact release-candidate commit and `Vercel Preview Comments: success`. The [protected Preview](https://mln-public-website-review-git-codex-sprint-2-beadf9-helios-1217.vercel.app) returned HTTP 302 to Vercel SSO when requested without authentication. The runtime database association and authenticated page behavior remain unverified; see the QA report.
- MLN manually confirmed Preview environment variables are assigned to all Preview branches and point to development Supabase `gmyjoupodijucedxhfgs`; production project `kzeihwfkefdsalimbrkq` is excluded. Treat this as dashboard configuration evidence, not an independent runtime connection test.
- Production readiness still depends on review preview validation, accessibility/performance measurement, reliable transactional email, MLN-approved inquiry privacy/recipient/retention configuration, company domain and ownership, final content and member-portal decisions, and separate release approval.

## Current implementation and evidence

- Current local Sprint 2 branch: `codex/sprint-2-readiness`, at `de1d595` (`Invalidate public CMS pages after content changes`). Read-only checks confirmed remote `main` at `4234408505b13b161b87b924c87cabc1c6248c32`; the feature branch is an ancestor and has the same tree. Sprint 2 retry code and documentation changes are uncommitted and unpublished. The review-preview login URL supplied in the user's screenshot responded HTTP 200 from Vercel; deployed commit metadata and active PR state were not checked.
- The local CMS implementation includes staff email-link authentication, role-aware Admin Controls navigation, content editing and approval workflows, private media, customer inquiries, cache revalidation, and a Super Administrator-only retry action for failed inquiry notifications. The user’s screenshots showed successful sign-in and CMS access on a Vercel review preview.
- Four ordered migrations are present locally. The user confirmed development dry-run success with no pending migrations; inspection confirmed matching versions and current schema/RLS/storage objects on `mln-public-website-dev`. No migration was reapplied. Authorized synthetic content and media role/RLS workflows were exercised and cleaned up on development only.
- `npm ci`, lint, TypeScript, seven automated tests, and a production build all passed. `npm ci` reported 0 vulnerabilities; `package-lock.json` is unchanged. The build was performed with a reserved local-test site URL and authorized access to the app’s existing Google Fonts imports.
- Root cause of the earlier npm internal error: the default restricted environment denied DNS/outbound requests. The same Node/npm versions and lockfile installed successfully when network access was allowed. The original project's `.env.local` was copied to the active ignored worktree after confirming its Supabase URL matches the development reference; secret values were not displayed. Inquiry SMTP configuration is absent. One authorized Auth sign-in request returned a provider error; delivery is unconfirmed and no retry was made.
- Schema inspection confirmed RLS on all CMS tables, private media storage (10 MiB limit and JPEG/PNG/WebP/PDF allowlist), CMS workflow/audit triggers, and active daily inquiry expiry. Synthetic test workflows verified authorized content/media role paths and were cleaned up. Inquiry and rate-limit tables have no direct anonymous/authenticated grants or policies; privileged server-side paths provide access. The Supabase security scan flags leaked-password protection as disabled; the development Free plan does not include this feature, so it was not enabled or upgraded.
- GitHub's Vercel check on base commit `de1d595` is green. The existing preview was checked at a 390px mobile viewport, but it is associated with the earlier feature branch and does not contain the unpublished Sprint 2 changes. A local server started, but the command environment could not reach its loopback port.
- The user’s screenshots showed Gmail SMTP settings saved in Supabase and a sign-in email received. This is a successful observed test, not evidence of reliable transactional delivery. A consumer Gmail account is not the recommended production mail transport.

### Inquiry email configuration still required

Local `.env.local` inspection confirmed the following inquiry variables are absent. Keep configured values out of chat, logs, and Git:

`MLN_SMTP_HOST`, `MLN_SMTP_PORT`, `MLN_SMTP_USER`, `MLN_SMTP_PASSWORD`, `MLN_SMTP_FROM`, `MLN_INQUIRY_NOTIFICATION_TO`, `MLN_INQUIRY_PRIVACY_NOTICE_APPROVED`, `MLN_INQUIRY_PRIVACY_NOTICE_VERSION`, `MLN_INQUIRY_PRIVACY_NOTICE_TEXT`, `MLN_PRIVACY_CONTACT_EMAIL`, and `MLN_INQUIRY_RETENTION_DAYS`.

For the Gmail account currently available, use `smtp.gmail.com`, port `465` (TLS) or `587` (STARTTLS), the full Gmail address as `MLN_SMTP_USER`, and a Google App Password as `MLN_SMTP_PASSWORD` (not the normal Google account password). Set `MLN_SMTP_FROM` to an address authorized to send through that provider; for consumer Gmail, use the same Gmail address. MLN must select the destination for `MLN_INQUIRY_NOTIFICATION_TO`.

MLN must supply and approve the exact privacy notice text and version, the responsible privacy contact email, and retention days (integer 1–3650); set the approval flag to `true` only after that review. `NEXT_PUBLIC_SITE_URL` must be the actual local or approved HTTPS site origin, and existing Supabase settings must remain pointed to the confirmed development project for development testing. Keep SMTP credentials and the Supabase secret in ignored local environment configuration; do not commit them. Do not infer policy values.

## Release gates

### Required before any public production launch

- MLN confirms control of the Vercel production project and the approved HTTPS domain/origin. No domain is currently purchased, per the user. Do not guess or configure one.
- Do not rerun or reapply the four migrations; the development project is up to date.
- Validate CMS staff roles, content lifecycle, media policies, inquiry isolation, RLS, scheduled cleanup, and cache invalidation against the development project.
- Approve official company, product, service, contact, and privacy copy/assets; finalize inquiry recipient, retention period, and privacy notice.
- Configure and verify a transactional email provider; test invitation and inquiry delivery without exposing credentials.
- Verify preview behavior in supported desktop and mobile browsers, accessibility basics, SEO/canonical/sitemap configuration, security headers, and error states.
- Keep MLN IT member login and sign-up disconnected until IT approves exact destinations and integration boundaries.
- Review production environment variables in Vercel. Never place secrets in `NEXT_PUBLIC_*` variables or source control.

### Actions requiring explicit user approval

- Applying migrations to any hosted database; production database changes.
- Promoting or deploying to production.
- Purchasing a domain or paid subscription.
- Credential rotation, ownership changes, member-system changes, destructive actions, and publishing current work to GitHub (push/PR/merge).

The user's earlier authorization to push and merge the completed Sprint 1 work does not authorize publishing this new Sprint 2 branch. No such action was taken.

## Safe next sequence

1. Continue read-only desktop/accessibility/performance/SEO review and verify the Vercel deployment association for the current branch.
2. App-level authenticated CMS/media/cache checks remain outstanding; synthetic hosted database content/media role and RLS checks have passed and were cleaned up. Inquiry isolation/delivery testing must wait for missing configuration and MLN-approved policy inputs.
3. After workflow checks pass, request separate authorization before publishing Sprint 2 to GitHub or deploying a new review preview.
4. Finish MLN content, domain, mail, privacy, and ownership decisions; obtain production approval before a production promotion.

## CEO demonstration checklist (Sprint 2, 2026-12-05)

- **Public website and themes:** Existing review preview was observed at mobile and desktop widths in the earlier QA checkpoint. Light/dark theme and current Sprint 2 responsive behavior still need a live browser walkthrough.
- **Admin Controls and staff roles:** The role-gated tab and CMS workspace were previously observed after super-admin sign-in. Development database RLS lifecycle checks passed for editor, moderator, anonymous visitor, and super-admin; latest authenticated UI testing is blocked by localhost browser connectivity.
- **Content and publishing:** Editor create/edit/submit, moderator publish/scheduled-unpublish/archive, public RLS visibility, and super-admin delete passed against synthetic development records. Scheduled time boundaries were verified in RLS and all probes cleaned up. Public page ISR may remain stale for up to 60 seconds after a time boundary.
- **Media:** Development private-bucket upload and role checks passed in the previous checkpoint; synthetic storage object and metadata were cleaned up. Authenticated interface replacement/presentation still needs browser verification.
- **Inquiry administration:** Super-admin-only same-origin retry path is implemented and mocked concurrency/failure/recovery tests pass. Live inquiry creation/email is disabled pending approved recipient, SMTP, privacy notice/contact, and retention values; no actual inquiry mail was sent.
- **Staff access:** Earlier screenshot evidenced one successful sign-in link and CMS session. Recent logs show SMTP `535 BadCredentials` and separate `429` Auth rate limiting; do not promise reliable staff email until Gmail App Password/transactional provider configuration is validated.
- **Existing main deployment:** GitHub shows the existing Vercel status as successful for the current main merge commit. Sprint 2 remains unpushed and undeployed; production environment/database association is still unverified.

### Management decisions needed before launch

- Confirm the production domain/site origin and authorized Vercel project owner.
- Supply the inquiry destination mailbox and approve privacy notice text/version/contact and retention period.
- Select a reliable transactional email provider and sender identity; confirm staff invitation process.
- Confirm final public product, service, bulletin, brand assets, and official contact information.
- Have MLN IT approve exact member-portal links and behavior before enabling member access.
- Approve the production database/environment release separately; Sprint 2 has not been pushed, merged, or deployed.

See [qa-report.md](./qa-report.md) for the evidence and limitations of current checks.

## Final Preview validation handoff (2026-12-05)

- **Development database:** Migration history is reconciled to canonical version `20261205080000` on `mln-public-website-dev` (`gmyjoupodijucedxhfgs`). The remote dry run reports no pending migrations. UUID column, validated check, RLS, grants, and policies were verified; inquiry count remains zero. Fresh `npm test` passed 13/13. No new migration or schema write occurred in this pass.
- **Preview deployment:** PR #2 remains open and draft at `53c8bb631dd426d50920c97c81888f9eb9208bca`; GitHub's Vercel status is `success`. The site remains SSO-protected. Authenticated runtime checks were not possible, so effective Preview Supabase association, staff authorization, ISR, browser accessibility/performance, console, and network state remain unverified.
- **Access limitation:** The Windows browser bridge could not reliably identify the active tab URL; direct web reading could not access the protected Preview. The authenticated browser automation alternative is metered, and no paid session was started. No protection was bypassed.
- **Release assessment:** Suitable for continued draft review, not production launch. Complete the read-only manual browser checklist in `qa-report.md`; separately resolve production domain/ownership, transactional mail, inquiry recipient/privacy/retention, official content, and release approval. Keep PR #2 in draft; do not merge or promote based on the green Vercel check alone.

### CEO demonstration checklist

- Show public pages, navigation, light/dark themes, responsive breakpoints, and approved branding in the protected Preview.
- Demonstrate staff access only from an already valid session; show Admin Controls and role restrictions without changing hosted content.
- Present historical development publishing results clearly as separate from this pass's read-only Preview checks.
- Explain retry fencing and its 13 passing automated tests; clarify SMTP is not exactly-once and no email was sent in this pass.
- State remaining gaps: authenticated Preview runtime checks, effective runtime database association, production ISR/Lighthouse/accessibility results, final domain/mail/privacy/content decisions, and separate production approval.

## Protected Preview QA update (2026-12-05)

- Public Preview navigation, theme persistence, homepage video controls, sticky anchor positioning, representative routes, service images, and responsive overflow at 320/390/768/1024/1440/1920 CSS px were observed. A three-card orphan at medium widths was centered in the local branch CSS.
- Unauthenticated Preview API checks returned no admin controls and 401 for CMS content. `/admin` shows “Setup required” and “No CMS access is active”; authenticated staff/CMS checks remain unavailable. No auth email or hosted write was attempted.
- **Runtime Supabase association is not verified.** Vercel dashboard showed the required Supabase variables scoped to Preview, but revealing `NEXT_PUBLIC_SUPABASE_URL` triggered an authenticator re-verification gate. The project ref and server-side DB target therefore remain unverified. Before any push, verify Preview deployment commit and variables; require ref `gmyjoupodijucedxhfgs` and confirm server-only DB configuration is development-only, never `kzeihwfkefdsalimbrkq`.
- No Lighthouse tooling or reliable browser performance timing was available. The local build passed, but the in-app browser and command environment timed out connecting to a temporary loopback server, so the local CSS change has not had runtime visual confirmation. This is an execution-environment limitation, not an app defect.
- Latest local checks: lint passed, TypeScript passed, tests 13/13 passed, production build passed with temporary HTTPS test origin, `npm audit --audit-level=high` found 0 vulnerabilities, and `git diff --check` passed.

## Post-push Preview verification (2026-12-05)

- The authorized commit `be02d1099a59454063f217fd8551de36bc12e98f` was pushed to `codex/sprint-2-readiness`. PR #2 remains open and draft. Vercel deployment `FpXZT8EBCJw2zzARZoANenWGgX2w` reached Ready for `be02d10`; its unique Preview URL is `https://mln-public-website-review-q1p7he327-helios-1217.vercel.app/`.
- Read-only verification on Preview confirmed the homepage, medium-width centered third audience card (781 CSS px branch alias), working mobile menu, and light theme toggle. The unique deployment displayed the expected 3-column audience cards at 1280 CSS px. `/admin` remains Setup required and locked.
- MLN manually reconfirmed the Preview ref `gmyjoupodijucedxhfgs`, unchanged dev publishable/secret keys, and no Production database overrides. Runtime server-side association was not independently observable in the browser, so record the project owner’s configuration confirmation separately from runtime proof.
- No authenticated CMS, content/cache mutations, additional email, Lighthouse report, or formal WCAG audit was completed. Vercel Speed Insights/Web Analytics are disabled; no field-performance metrics are available. No production action or migration occurred.
- No source changed after the already recorded lint, TypeScript, 13/13 test, production build, npm audit (0 high-severity vulnerabilities), and diff-check results.

## Preview authentication and read-only CMS follow-up (2026-12-05)

The staff magic link now completes successfully on the protected Preview. The user performed one fresh sign-in and confirmed the CMS opened. At commit `6ef649955d148ed6c1c3c8000251d7fb76035633`, Vercel reported a successful deployment and the stable branch Preview loaded the authenticated `/admin` workspace. The session endpoint returned `showAdminControls: true`; the UI identified the account as Super Administrator.

A development Auth log aggregate showed the preceding verification request was sent with a localhost redirect. The source fix now rejects configured localhost origins in production builds and uses the stable Vercel branch URL for Preview auth callbacks, failing closed if it is missing. Automated coverage and fresh lint, TypeScript, 19/19 tests, production build, npm audit (0 vulnerabilities), and diff checks passed. No hosted settings, database, content, or media were changed in this read-only follow-up.

Read-only browser review found two published products on the public listing and a rendered product detail, an empty public Bulletin Board, one existing archived media item, two existing archived test content records, two published products, one Super Administrator in staff access, and no waiting inquiries. No console errors or warnings were captured on sampled admin/public pages. Existing archived records were left intact.

Production launch remains unauthorized and not ready. Direct Vercel runtime database association was not independently inspected; the previously recorded manual confirmation identifies development ref `gmyjoupodijucedxhfgs` and excludes production. Mutation-based cache/ISR, lower-role live browser tests, Lighthouse, and formal WCAG audits remain incomplete. See `qa-report.md` for evidence and limitations.
