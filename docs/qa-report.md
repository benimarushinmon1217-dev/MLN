# MLN Website — QA Status (2026-12-05)

**Scope:** Current local Sprint 2 checkout, public website, CMS application, authentication flows, inquiry handling, deployment readiness, and preserved member-system boundary.

**Checkout:** `codex/sprint-2-readiness` at code checkpoint `87c175b`, following `8d6440a`. Sprint 2 remains local; no push, PR, or deployment was performed.

**Status:** Local lint/type/test/build checks pass, and the CMS database schedule window was exercised through development RLS with cleanup. Authenticated app-level browser flows, public HTTP cache behavior, inquiry email delivery, and current Sprint 2 deployment behavior remain unverified.

## Verified in this audit

- The checkout was clean before documentation updates and code changes and is on a dedicated local Sprint 2 branch. No push, pull request, or production deployment was performed for Sprint 2.
- Current repository contains four ordered CMS migrations, the Next.js CMS routes and APIs, role-gated “Admin Controls” navigation, inquiry handling, private-media flows, and public cache revalidation code.
- The CMS architecture is documented as separate from MLN IT’s member system. Member login and sign-up remain unconnected, with no member data/API integration in scope.
- The SMTP settings screenshot supplied by the user showed a successful Supabase settings save with Gmail SMTP host, sender, and username configured. A later screenshot showed the magic-link email arriving and successful super-admin CMS access. This verifies the observed sign-in path at that time; it does not establish ongoing inbox delivery or production readiness.
- The user-provided preview screenshots showed the Admin Controls tab and CMS workspace after sign-in.
- Added a Super Administrator-only inquiry notification retry endpoint and action. The handler rejects cross-origin, unauthenticated, non-super-admin, and invalid-ID requests. The service atomically claims pending, failed, or stale-sending notifications before sending, to avoid concurrent duplicate retries.
- A follow-up read-only review of the retry route, permission map, and inquiry panel found no new static blocker. End-to-end retry and send behavior remains unverified; local SMTP/notification/privacy settings are absent, and hosted test records/storage writes require the stated approval.
- `npm ci` — passed with 399 packages installed, lockfile unchanged, and 0 vulnerabilities reported.
- `npm run lint` — passed.
- `npx tsc --noEmit` — passed.
- `npm test` — passed: 7 tests, 7 passed, 0 failed, including new authorization/origin/ID/in-progress retry coverage.
- `NEXT_PUBLIC_SITE_URL=https://www.mln.example.test npm run build` — passed with Next.js 16.4.6; the preview origin is reserved for local verification and is not a production URL.
- Development project `gmyjoupodijucedxhfgs` was independently inspected read-only. Its four migration versions match the user's report; the user's dry run passed with no pending migrations. CMS content, media, audit, inquiry, and rate-limit tables have RLS enabled. Inquiry and rate-limit tables have no direct `anon`/`authenticated` grants or RLS policies; content/media/audit tables have role-specific policies. No migration was reapplied.
- Read-only schema checks found CMS content workflow/audit triggers, media owner-path/audit/update triggers, and an active `mln-expire-customer-inquiries` daily job. The media bucket is private, capped at 10 MiB, and allows JPEG, PNG, WebP, and PDF.
- Development Auth security scan reports leaked-password protection disabled. This hosted Auth setting was not changed; enabling it needs approval.
- The active worktree has ignored `.env.local` copied from the original MLN project after confirming it targets the named development Supabase project. Secret values were not displayed. The inquiry service's SMTP host/credentials/sender, notification recipient, approved privacy notice/contact, and retention settings are all absent; no inquiry email was sent.
- GitHub's Vercel status check for base commit `de1d595` reports success. Browser QA of the already-hosted review preview confirmed the home, products, services, bulletin, and staff sign-in pages rendered at 390px with no horizontal overflow; sampled images loaded, and staff sign-in is `noindex,nofollow`. This preview is tied to the earlier feature branch, not unpublished Sprint 2 work.
- The same existing preview homepage rendered at 1440px without horizontal overflow. Its sampled document has one main landmark, one H1, a meta description and canonical URL, and no images missing alt attributes. This is a narrow structural check, not formal accessibility or performance conformance.
- A clean, unauthenticated HTTPS GET to the preview inquiries API returned `302` (redirect to the staff sign-in flow), confirming that the deployed preview does not return inquiry data without a session. This checks the existing preview only, not the unpublished Sprint 2 branch.
- A local dev server reported ready, but the command environment could not connect to its loopback port. Local HTTP smoke testing therefore remains blocked; hosted preview checks above are a separate artifact.
- Network-enabled, unauthenticated checks reached npm, GitHub, Vercel, Google Fonts, and the confirmed development Supabase host. DNS/outbound traffic was denied in the default restricted command environment. The Supabase host root returned HTTP 404, indicating the host responded; this does not establish database credentials or SQL connectivity.
- The review-preview login URL shown in the user's screenshot returned HTTP 200 from Vercel. The deployment's commit metadata and CMS/database connectivity were not verified.
- An earlier `supabase db push --dry-run --skip-vault --remote=gmyjoupodijucedxhfgs` attempt stopped with `AccessTokenRequiredError`; this was superseded by the user's later successful dry run and current read-only hosted schema inspection. No migration or Vault secret was changed in this sprint.
- Static inspection of local migrations was supplemented by current read-only inspection of hosted development schema/RLS and storage metadata; neither action wrote to the database.
- Default restricted `npm ci` attempts emitted npm’s `Exit handler never called!`. The same Node 24.15.0/npm 11.12.1 and lockfile installed successfully when network permission was granted, identifying the sandbox’s blocked network path as the cause; npm/Node compatibility and project file write access were not the cause.
- Active PR list/status and current Vercel deployment state remain unverified. Public host reachability does not reveal the private repository’s PRs or deployment state.

## Historical evidence (pre-CMS; do not treat as current CMS QA)

Earlier pre-CMS QA recorded a successful local production build and a 60-combination public-route/viewport review at 320, 375, 640, 896, 1152, and 1440 CSS pixels, along with basic navigation, form validation, metadata and SEO checks. Those checks preceded the CMS implementation and do not validate current CMS behavior. The limited 390px current-preview results are recorded above; broader current-branch checks remain outstanding.

## Still unverified or blocked

- Full accessibility checks and desktop responsive review of the latest Sprint 2 commit.
- App-level staff invitation and role changes, media upload, content workflow, cache freshness, inquiry submit/notification/retry, and failure handling remain unverified. Hosted synthetic role/RLS content/media flows are separately validated above. Inquiry configuration and approved business inputs are still missing; no inquiry email was sent.
- Whether the existing Vercel success check is an active project deployment of the current local Sprint 2 branch. Sprint 2 is unpublished; no deployment action was taken.
- SMTP delivery reliability. The configured personal Gmail SMTP provider is not a verified transactional-mail service and the saved credentials must remain private.
- Formal accessibility conformance, production performance, and security testing. No current independent audit is claimed.

## Advanced integration and QA continuation (2026-12-05)

- **Fresh local tests after retry-state extraction:** `npm test` — 9 passed, 0 failed; includes mocked concurrent retry (one sender), stale-claim recovery, and failed transport behavior. `npm run lint` — passed. `npx tsc --noEmit` — passed.
- **Production build:** `NEXT_PUBLIC_SITE_URL=https://www.mln.example.test npm run build` completed successfully on Next.js 16.4.6. The origin is reserved for local checks and is not a production domain.
- **Dependency security:** `npm audit --audit-level=high` completed with 0 vulnerabilities. The default sandbox could not resolve npm registry for this request; the read-only audit succeeded with authorized network access. No dependencies or lockfile were changed.
- **Development-only time-window test:** Confirmed the database was the authorized project before each write. Anonymous RLS saw zero rows before publication, one row within the active schedule, and zero after unpublish time. The row remained in `published` state with its elapsed schedule, confirming visibility is controlled by request-time RLS predicates. Two probe bulletins, all exact-target audit rows, were deleted; final cleanup returned zero/zero. No migration or production/member-system write occurred.
- **Cache limitation:** `revalidatePublicContent` is called by CMS mutations. The pinned Next.js documentation says Route Handler `revalidatePath` marks a route for regeneration on the next visit. Public CMS routes additionally use 60-second ISR, so a cached public response may lag the underlying time-based RLS transition by up to that window. No hosted scheduler is present for these content schedules and none was configured.
- **Auth provider investigation (read-only, prior 24-hour Auth logs):** Two Gmail SMTP attempts returned `535 5.7.8 Username and Password not accepted`; seven Auth entries returned `429 email rate limit exceeded`. The former is the provider credential rejection; the latter is a separate Auth email rate limit. No additional email was sent. The screenshots had shown an earlier successful sign-in link, but current credentials/delivery remain unverified.
- **Local browser/runtime:** Next dev reported ready on port 3100, but browser and PowerShell loopback requests timed out; the elevated loopback attempt also timed out. The local server was stopped. Authenticated UI/API tests remain blocked by this boundary, not passed.
- **Existing main Vercel status:** GitHub reports `Vercel: success` on main merge commit `4234408505b13b161b87b924c87cabc1c6248c32`. This does not establish environment values, database association, or the status of unpublished Sprint 2 code.
- **Security review scope:** Existing CMS role gates reserve inquiry retry for super-admin; the retry handler checks same origin, session role, UUID shape and service configuration before dispatch. Database role workflows were independently tested at the authorized dev RLS layer. No broad external penetration, formal accessibility, production performance, or dependency audit is claimed here.
- **Remaining release blockers:** shared browser/runtime connectivity; authenticated CMS/media UI checks; public HTTP cache-freshness check; read-only verification of the current main Vercel deployment association; approved transactional email and inquiry privacy/recipient/retention settings; MLN domain/production ownership decisions.

## Release blockers

- Development migration preflight is complete and the development database is up to date. Do not reapply the four existing migrations. Authorized test-created content/media and their matching audit records were removed after integration checks.
- Confirm MLN ownership and a production site origin/domain, Vercel project settings, official content/assets/contact details, privacy notice/retention and notification recipient before enabling public inquiries.
- Obtain a transactional SMTP provider and validate deliverability before relying on automated staff access or inquiry notifications.
- Keep member-system destinations disabled until MLN IT approves exact URLs and integration behavior.
- The user has authorized development-only synthetic CMS/media workflows, which have now been exercised. A real Auth sign-in email allowance has been used once and returned a provider error; do not resend without resolving the provider cause. Inquiry tests require the missing SMTP configuration and MLN-approved recipient/privacy/retention inputs first.

## Sprint 2 authorized development integration checkpoint (2026-12-05)

- Confirmed each hosted write used the development project reference `gmyjoupodijucedxhfgs`; production reference was not used. No migration was reapplied.
- **Synthetic content lifecycle:** editor create/edit/submit-to-review passed; moderator publish and schedule-unpublish passed; anonymous role read the published item; moderator archive passed; super-admin delete passed. Anonymous visibility was verified while published (one row). All seven audit events belonging to this exact synthetic content UUID were deleted after the test. Final content and matching audit counts were zero. The scheduled timestamp was stored and returned; automatic unpublishing after that timestamp was not waited for or verified.
- **Synthetic media:** private-bucket upload, metadata visibility and role-based archive checks passed in the earlier checkpoint. The asset, metadata row, and storage object were removed. Final counts were zero.
- **Authentication:** exactly one authorized test-account sign-in email API attempt returned a generic provider error. Delivery was not confirmed and no second attempt was made.
- **Inquiry form/email:** no inquiry row was inserted and no inquiry email was sent. Configuration is incomplete; missing/placeholder local variable names are `MLN_SMTP_HOST`, `MLN_SMTP_PORT`, `MLN_SMTP_USER`, `MLN_SMTP_PASSWORD`, `MLN_SMTP_FROM`, `MLN_INQUIRY_NOTIFICATION_TO`, `MLN_INQUIRY_PRIVACY_NOTICE_APPROVED`, `MLN_INQUIRY_PRIVACY_NOTICE_VERSION`, `MLN_INQUIRY_PRIVACY_NOTICE_TEXT`, `MLN_PRIVACY_CONTACT_EMAIL`, and `MLN_INQUIRY_RETENTION_DAYS`. MLN must supply the destination mailbox and approve the notice, version, privacy contact, and retention duration before enabling the service.
- **Leaked-password protection:** not enabled because the connected development project is on the Free plan and this feature requires a paid tier. No upgrade was made.
- Earlier checks were rerun after this integration checkpoint; fresh command results follow.

### Fresh local verification (2026-12-05)

- `npm run lint`: passed.
- `npx tsc --noEmit`: passed.
- `npm test`: 7 passed, 0 failed.
- `NEXT_PUBLIC_SITE_URL=https://www.mln.example.test npm run build`: passed; output includes `/api/admin/inquiries/[id]/retry`.
- `git diff --check`: passed; Git printed line-ending normalization notices for two Markdown files only.
- Local production server startup succeeded on port 3100, but local HTTP requests failed to connect from this command environment. No authenticated browser/API smoke test was completed.
- Exact missing inquiry configuration keys and Gmail SMTP setup requirements are documented in `deployment-readiness.md`; no credential values are recorded.

This report records verification status only; it is not a production launch approval.

## Runtime browser QA addendum (2026-12-05)

- **Externally started Windows runtime (user-provided evidence):** The user reports that PowerShell `Test-NetConnection 127.0.0.1 -Port 3100` returned `TcpTestSucceeded: True`, `Invoke-WebRequest` returned HTTP 200 with 66,004 bytes, and the response included `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`. This supersedes earlier command-environment loopback failures for the current server session; those failures were execution-environment limitations, not proof of an app defect.
- **Browser reachability:** Connected to the existing server without restarting it. Public home, products, services, bulletin, about, contact, staff sign-in, and admin pages rendered. Public routes showed expected page titles/headings and shared footer navigation. Mobile navigation opened and navigated to Products; the theme toggle switched from dark to light. A narrow viewport showed no obvious horizontal overflow.
- **Route protection:** On `127.0.0.1:3100`, the admin session endpoint reported `showAdminControls: false`, and the CMS content API returned `401 Unauthorized`. On the authenticated `localhost:3100` browser session, `/admin` showed the super-admin CMS workspace. No additional authentication email was sent.
- **CMS write attempt:** A clearly synthetic draft was entered through the UI, but the save was rejected with `403 Request origin is not allowed.` No draft was created. Source inspection found the local runtime is on `localhost:3100` while `NEXT_PUBLIC_SITE_URL` is configured for `localhost:3000`; the same-origin guard requires the configured origin. This is a local port/configuration mismatch, not a failed database write. The environment/server was left unchanged to preserve the manually started process.
- **Media and existing content:** The CMS displayed one already archived media item with a development test alt-text note and two archived `MLN DEV TEST` content items. They were not altered because this session did not create them. No replacement/upload/delete was attempted.
- **Live publishing/cache and schedule:** Not verified through the application UI because the same-origin guard rejected the draft save. Prior development database RLS/schedule checks remain separate evidence; they do not prove public-page cache invalidation or browser-scheduled visibility.
- **Performance/accessibility limits:** The browser confirmed landmarks, named controls, headings, image alternatives, and working theme/mobile navigation on sampled pages. A formal accessibility audit, desktop-wide viewport sweep, Lighthouse run, and browser performance measurements were not completed; the in-app performance timing probe was unsupported by the browser bridge.
- **Manual browser checklist when the local origin is aligned:** (1) Start/reconfigure the development server with `NEXT_PUBLIC_SITE_URL=http://localhost:3100` (or use port 3000 consistently), preserving the current session as needed. (2) Sign in only if the existing session has expired; do not send repeated auth emails. (3) On development only, create uniquely named synthetic content and media; verify edit, review, publish, public listing/detail visibility, replacement, archive/unpublish, and test-only cleanup. (4) Check public cache refresh after publish and after scheduled visibility boundaries, allowing the documented 60-second ISR window. (5) Check the public site at 320, 390, 768, and 1440 CSS pixels in both themes, keyboard navigation/focus, and reduced motion. (6) Run Lighthouse/accessibility tooling in the user's browser if available. Do not use real customer information or send inquiry/auth emails.

This addendum supersedes prior statements in this report that the local server could not be reached in the browser. It does not claim CMS publishing or media replacement passed.

## Sprint 2 final engineering continuation (2026-12-05)

- **Runtime connectivity:** Started Next.js once on `127.0.0.1:3117`; Next reported ready, but the command environment could not observe a listening socket and requests to both `localhost` and `127.0.0.1` timed out. IPv6 loopback refused the connection. The in-app browser also timed out. Process ownership/firewall profile details could not be read because Windows denied the relevant CIM access. The server was stopped; no firewall/proxy restrictions were changed. Authenticated UI and HTTP cache behavior therefore remain unverified.
- **Fresh verification:** `npm test` passed (10/10); `npm run lint` passed; `npx tsc --noEmit` passed; `npm audit --audit-level=high` passed with 0 vulnerabilities. A normal `npm run build` failed because `.env.local` supplies a localhost site URL and production metadata validation requires HTTPS. The build then passed with a temporary reserved HTTPS test origin (`https://www.mln.example.test`); no env file was modified. Route output included all expected admin APIs, `robots.txt`, and `sitemap.xml`.
- **Static security review:** Confirmed CMS role authorization is server-side from validated Supabase claims; mutating CMS APIs enforce same-origin checks; service-role access is in server-only modules; inquiry retry is Super Administrator-only; media upload bounds request size, allowlists MIME types, validates file signatures, requires image alt text, and writes new media as draft; public media uses short-lived signed URLs. This was source inspection, not a penetration test. No concrete application-code defect was established in this review.
- **Cache/scheduling:** Existing public pages use 60-second ISR. CMS mutations invalidate the homepage and relevant listings/details. Scheduled visibility is enforced by the public content query/RLS; an already cached page can show stale content until revalidation (up to the documented 60-second interval). No freshness SLA or scheduling business policy was supplied, so cache timing was not changed.
- **Accessibility/SEO/performance:** Static inspection found reduced-motion rules, image alt handling, navigation labels, results live announcement, dynamic sitemap and robots routes, and preview no-index metadata as implemented. No new visual browser review, formal accessibility audit, Lighthouse run, or production field performance check was possible in this environment.
- **Mail:** No real email was sent. The latest Auth provider errors remain distinct from inquiry transport configuration. Gmail SMTP needs the account's Google App Password (not its normal password); transactional reliability is not established. Inquiry recipient, approved privacy notice/contact, and retention inputs remain unresolved.
- **Application changes:** None in this continuation; no defect was changed without clear evidence. Branch remains `codex/sprint-2-readiness`; no push, merge, hosted database write, DNS change, or deployment occurred.
- **Next incomplete phase:** Manually verify localhost browser reachability and authenticated CMS workflows in the user-facing Windows browser, then test public ISR/cache freshness against development synthetic scheduling. Continue with the documented management decisions before release.
