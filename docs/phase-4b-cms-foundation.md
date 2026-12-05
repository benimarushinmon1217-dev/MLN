# Phase 4B — Supabase CMS and public inquiries

**Historical status (superseded 2026-12-05):** The application and migrations were implemented on `feature/mls-premium-ui-redesign`. At that time, no MLN-owned Supabase project, identity settings, inquiry mailbox, privacy notice, or SMTP connection was available.

**Current status (2026-12-05):** The user provisioned `mln-public-website-dev` (`gmyjoupodijucedxhfgs`). The user confirmed its dry run passed with no pending migrations; inspection verified the four local migration versions, CMS schema/RLS, private media bucket, triggers, and active inquiry expiry job. Authorized synthetic content/media role and RLS lifecycle tests passed and all test records/files/audit rows were removed. One authorized current Auth sign-in email attempt returned a provider error; inquiry mail remains unconfigured and no inquiry email was sent. The local ignored environment targets the development project. App-level browser/cache workflows remain unverified; production remains untouched. See [deployment-readiness.md](./deployment-readiness.md) and [qa-report.md](./qa-report.md) for current evidence and gates.

## Scope and boundaries

This project operates the public MLN website and its CMS only. It does not create member accounts, member data, private member dashboards, SSO, member APIs, or member transactions. Member Login and Sign Up stay visible and disabled with an “under development” notice; their destination URLs are not read or used. The CMS staff identity is separate from the existing MLN IT member system.

The website currently uses the approved local Phase 4A company content. When the CMS is deliberately enabled, public products and bulletins are read through the existing `PublicContentSource` boundary. Services remain fixed local website content and are not managed through the CMS. The historical seed migration also inserts service rows; the application ignores those rows. `MLN_PUBLIC_CMS_ENABLED` remains `false` by default; when it is enabled, database errors and an empty CMS return no CMS listings rather than exposing stale local records. Product images already supplied with Phase 4A remain attached by stable product slug; new content can use published CMS images.

## Implemented application behavior

- `/admin` is not indexed and shows setup information while locked. Staff access uses Supabase Auth email links with account creation disabled (`shouldCreateUser: false`). A signed and refreshed Supabase session is validated server-side with `auth.getClaims()`; only trusted `app_metadata.cms_role` claims establish a CMS role. Proxy refresh is not treated as authorization. Super Administrators alone receive the private inquiry panel/API; other CMS roles receive `403`.
- Roles are `super_admin`, `administrator`, `moderator`, and `content_editor`. Only Super Administrators can assign roles and manage staff. Administrator and Moderator can review, publish, schedule, and archive public content and approve media. Content Editors can create/edit their own work and submit it for review; they cannot approve or publish.
- Super Administrators can invite named staff by email and assign roles from the workspace. Invitation email delivery uses Supabase Auth’s SMTP settings. The first Super Administrator is bootstrapped after the project is provisioned and the initial staff identity has been invited.
- The content workspace supports bulletin and product drafts; edit; submit for review; return to editor; approve/publish; UTC scheduling; archive/restore; published-image attachment; and audit history in the database. Services remain static and are hidden from CMS listing, editing, and deletion. Public content is limited by RLS to records whose published time has arrived and whose unpublish time has not passed. Edits to reviewed or published content return it to draft, including a database trigger to prevent direct REST changes from bypassing that behavior.
- Media uploads accept JPEG, PNG, WebP, and PDF up to 10 MiB. The server caps multipart request bytes, checks file signatures, requires image alt text, writes files to a private bucket using non-overwrite random paths, and creates a draft metadata record. SVG is not accepted. Published images are delivered through an endpoint that checks published metadata and issues a 60-second signed URL. PDFs are served as downloads. The media and content changes are audited by database triggers.
- `/api/inquiries` validates and normalizes customer submissions server-side, checks the configured website origin, limits payload size, uses a honeypot, requires a valid hosting-proxy client IP, and rate-limits to five requests per IP hash in a 15-minute window. Full IP addresses are not stored; the rate bucket and inquiry IP hash use HMAC with the server-only Supabase secret. Inquiry rows and rate buckets have RLS enabled and no grants or policies for `anon` or `authenticated`; the server-only secret is used for inquiry writes. A request UUID makes public retries idempotent. Email is sent server-side through the configured SMTP transport. Super Administrators can also retry unsent notification emails from the private inquiry panel; the endpoint enforces same-origin and role checks and atomically claims pending, failed, or stale-sending rows before delivery. Unit tests cover handler authorization, while live SMTP and database behavior remain unverified.
- The contact form stays disabled until the Supabase URL/secret, approved notice text and version, privacy contact, retention, SMTP sender and credentials, notification inbox, and public origin are configured. It presents the approved notice and retention period before collection and requires consent. Unapproved personal-information collection is not enabled.
- Daily Supabase Cron cleanup removes inquiries and rate-limit buckets after their configured expiry. Public pages revalidate every 60 seconds; routes use restrictive response headers. Security headers include frame denial, MIME sniff prevention, referrer policy, and a limited permissions policy.

## Database layout and privacy

Migration files are ordered in `supabase/migrations/`:

1. `20261203123059_public_cms_customer_inquiries.sql` creates public CMS content, private media metadata and bucket policies, audit events, isolated customer-inquiry/rate-limit tables, RLS/grants, database workflow/audit triggers, and the inquiry expiry schedule.
2. `20261203130000_seed_phase4a_public_products_and_services.sql` seeds the existing approved product/service descriptions into CMS public content.

Public CMS content contains no member or inquiry records. Customer inquiry details are held in a separate table; public and authenticated CMS clients cannot read or write it. Inquiry details are included in the internal notification email. MLN must approve whether this duplicate email delivery is appropriate for its mailbox retention practices.

Auth roles are read from trusted Supabase `app_metadata`, never `user_metadata`. New-user sign-up is disabled in local Supabase configuration. The hosted project must be configured the same way. The secret key is server-only. It bypasses RLS, so its use is limited to inquiry records, published-media signing, invitation/role administration, and initial bootstrap. Public content reads use only the publishable key and RLS.

The four migrations are applied to the confirmed development project and its migration history matches local; do not reapply them. Hosted schema, RLS, bucket, triggers, and cron metadata were inspected. Synthetic content/media role workflows were tested on development and cleaned up; no production migration was applied. App-level behavior, cache freshness, and inquiry notification remain unverified.

## Setup sequence for MLN

1. The MLN development project is provisioned. Before production, MLN should confirm organization ownership, region, plan, backups, MFA requirements, and approved developer access. The production project was not used.
2. Copy `.env.example` to a private, ignored `.env.local` for local development. Obtain the HTTPS project URL, `sb_publishable_...` key, and server-only `sb_secret_...` key from the MLN project. Add them only to local secret storage and MLN-owned Vercel Preview/Production environments; never commit them.
3. Configure Supabase Auth’s Site URL and allowed redirect URL as the approved website origins, disable public sign-ups, set approved email delivery/SMTP, and decide whether MFA and Auth CAPTCHA are required and available. Review Supabase Auth email-rate limits and protect the public staff sign-in route against automated email-link requests. Do not reuse member-system identities or credentials.
4. Development database setup and migration preflight are complete. Do not reapply the four migrations. The user authorized development-only synthetic content/media tests and those tests passed. Confirm product content review before enabling CMS-backed public listings.
5. Set `MLN_INITIAL_SUPER_ADMIN_EMAIL` to the developer’s MLN-approved/invited staff email and run `npm run cms:bootstrap` once, using local environment variables and the MLN project’s secret key. This sends an invitation if no user exists, sets `app_metadata.cms_role=super_admin`, and records the bootstrap in the audit table. The staff member must open the invitation/sign-in link and refresh the session. Do not run this against a non-MLN project.
6. From the Super Administrator’s Staff Access panel, invite staff, assign only the agreed roles, and test that editors cannot publish or administer staff, and that administrators/moderators cannot assign roles or configure the system.
7. Set up the MLN-approved SMTP transport and designated company inquiry mailbox. Provide the company-controlled sender address and verify its sending-domain records with the selected email service. Choose the privacy notice wording/version, privacy contact email, and inquiry retention days. The notice must identify information collected, purpose, processing/scope, recipients/processors, controller contact, retention, and applicable rights. Have MLN privacy/legal review and approve the exact text before setting `MLN_INQUIRY_PRIVACY_NOTICE_APPROVED=true`.
8. Configure `NEXT_PUBLIC_SITE_URL`, company-owned GitHub/Vercel/domain/Cloudflare resources, project secrets, and deployment origin. Verify login callbacks, contact-origin checks, Vercel IP rate limiting, form/email success and failure paths, privacy display, and no public inquiry access. For a hosting platform other than Vercel, ensure it overwrites/provides the single `x-real-ip` value from a trusted edge and does not pass client-supplied values through.
9. Test data export, backup/restore, member-system independence, accessibility, privacy/retention cleanup, and the production content/review workflow before launch. Do not switch the public website to CMS content until MLN signs off the seeded records and the rollback plan.

Vercel documents `x-real-ip` as identical to its `x-forwarded-for` client-IP header and says it overwrites `x-forwarded-for` to prevent spoofing; the endpoint intentionally ignores forwarded-for lists and accepts only one valid `x-real-ip` address. [Vercel request headers](https://vercel.com/docs/headers/request-headers).

## Environment variables

See [.env.example](../.env.example). Server-only secrets: `SUPABASE_SECRET_KEY`, `MLN_SMTP_PASSWORD`, and `MLN_SMTP_USER`. Public values: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. `MLN_PUBLIC_CMS_ENABLED` is a server-side feature switch. No production value is supplied here.

## Known limitations and production blockers

- No MLN-owned Supabase organization/project, URL, key, or SMTP configuration exists in this task environment. A connected Supabase account showed only a project owned by another organization, which was not used.
- No initial Super Administrator email, company inquiry notification inbox, company-controlled mail sender, exact approved privacy text/version/contact/retention, or public website domain was supplied.
- Hosted development schema and RLS have been inspected, and synthetic content/media role behavior was exercised directly. Authenticated application workflows and local Supabase database tests still need verification; Docker is unavailable.
- Media signature checks detect common file headers; malware scanning and decoded image dimension/pixel validation are not present. MLN must approve a malware scanning process or require one before public uploads.
- Auth role changes apply on refreshed claims; existing access tokens can retain their signed role until refreshed/expired. Confirm token lifetime and session revocation requirements with MLN. Auth sign-in abuse protection still depends on MLN’s Supabase Auth limits/CAPTCHA configuration. SMTP delivery acceptance does not guarantee final email delivery; MLN needs delivery monitoring and an operator-owned retry procedure.
- Public content uses simple plain text with React escaping, not rich HTML. Scheduled publication is hidden until its timestamp by RLS and becomes visible through 60-second page revalidation; verify timing against the production cache path.
- The CMS supports public bulletins, products, and media. Services, company profile/about page fields, and site-wide navigation remain local integrated content; CMS management for those fields is not implemented.
- The Super Administrator inquiry workspace is read-only; it does not yet support assignment, status tracking, reply history, or a background email queue/retry worker. Configure mailbox operations/monitoring before launch.

## Verification record

- `npm run lint`: passed.
- `npx tsc --noEmit`: passed.
- `npm run test`: passed (6 tests: role boundaries, content workflow, media validation, inquiry validation, endpoint protections, and audit shape).
- `npm run build`: passed; Next.js generated the public pages and protected admin/API routes.
- `npm audit --omit=dev`: passed; zero production dependency vulnerabilities reported.
- `git diff --check`: passed after cleanup.
- Supabase SQL lint/runtime validation: not completed; the local database connection was refused at 127.0.0.1:54322 and Docker is unavailable.
- No hosted MLN Supabase project was migrated or tested. Do not treat this implementation as production-ready until MLN has tested hosted configuration, privacy approval, origin/IP behavior, SMTP delivery, restore process, and RLS policies.
