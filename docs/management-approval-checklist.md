# MLN Website — Management Approval Checklist

Use this checklist to collect company decisions before publication or production launch. Unchecked items are outstanding requirements, not assumptions Codex may fill in. No item here authorizes a hosted change by itself.

## Content and brand

- [ ] Name the accountable website content owner and final public-copy approver.
- [ ] Approve official company name, tagline, overview, About copy, history/mission/values (if wanted), and public claims.
- [ ] Supply approved product names, descriptions, specifications, categories, usage limits, warranty/pricing/certification information only where supported, and product inquiry links.
- [ ] Approve service names and descriptions; confirm which service offerings MLN actually provides.
- [ ] Supply actual bulletin announcements, dates, event details, and URLs; decide how sample records and archived `MLN DEV TEST` records should be handled before launch.
- [ ] Supply the approved logo, company/product/service imagery, usage rights, credits, and accessibility descriptions.
- [ ] Review all placeholder/sample copy and approve the final search/share titles and descriptions.

## Legal, privacy, contact, and inquiry operations

- [ ] Have MLN’s legal/privacy owner supply and approve the public privacy notice and version/date. Do not copy a generic policy as company policy.
- [ ] Name the privacy contact address and approve the inquiry retention period and deletion owner/process.
- [ ] Approve whether the public inquiry form may be activated, what fields are necessary, and the authorized notification mailbox.
- [ ] Name the operational owner and backup for receiving, responding to, retrying, and monitoring inquiry email.
- [ ] Select an MLN-approved transactional email provider and authorize its setup. Gmail personal SMTP is not yet a proven transactional delivery service.
- [ ] Approve public contact email, phone, physical address, office hours, and response expectations.
- [ ] Confirm that the website should not make guarantees about savings, performance, response time, availability, or technical suitability unless supported and approved.

## Staff access and publication workflow

- [ ] Name staff account owners and list which people need Content Editor, Moderator, Administrator, or Super Administrator access.
- [ ] Confirm that only the designated Super Administrator may manage staff roles and inquiry retries.
- [ ] Approve a lower-role development test plan (temporary named development accounts, roles, time window, and removal) before hosted accounts or role changes are created.
- [ ] Name the person(s) who review and authorize public content and the fallback approver.
- [ ] Decide who owns periodic review of published and scheduled content.

## Hosting, domain, and MLN IT boundary

- [ ] Identify the organization/account that will own the production GitHub repository, Vercel project, billing/renewal, incident response, and access recovery.
- [ ] Select and purchase a company-owned domain through MLN’s approved process; decide who owns registrar/DNS access. No domain or DNS change is included here.
- [ ] Approve the canonical HTTPS site origin and production deployment environment after ownership is clear.
- [ ] Confirm Preview uses only the development database and production uses only the separately managed production project before any deployment promotion.
- [ ] Identify MLN IT’s owner for any future member login/signup integration, destination URLs, identity/session model, APIs, and security review. The website does not currently connect to that private member system.
- [ ] Decide whether member Login/Sign Up remain disabled until MLN IT approves integration requirements.

## Release approval

- [ ] Review the current acceptance report, known limitations, and remaining blocked items.
- [ ] Approve official content, privacy/contact data, media rights, and staff access before publication.
- [ ] Confirm domain, hosting ownership, runtime database isolation, operational email, backup/recovery, and release monitoring.
- [ ] Approve lower-role QA and development-only hosted ISR tests separately if those tests are desired.
- [ ] Provide explicit authorization for production deployment only after the above gates are satisfied.
- [ ] Keep PR #2 in draft or mark it ready only after management has reviewed the release candidate. Do not merge solely because automated checks pass.

## Configuration names for later implementation

Environment variable names were inspected; values are intentionally omitted:

- Public app/Supabase: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `MLN_PUBLIC_CMS_ENABLED`.
- Server-only Supabase privilege: `SUPABASE_SECRET_KEY` (never use a `NEXT_PUBLIC_` prefix).
- Inquiry email: `MLN_SMTP_HOST`, `MLN_SMTP_PORT`, `MLN_SMTP_USER`, `MLN_SMTP_PASSWORD`, `MLN_SMTP_FROM`, `MLN_INQUIRY_NOTIFICATION_TO`.
- Policy inputs required before the inquiry form activates: `MLN_INQUIRY_PRIVACY_NOTICE_APPROVED`, `MLN_INQUIRY_PRIVACY_NOTICE_VERSION`, `MLN_INQUIRY_PRIVACY_NOTICE_TEXT`, `MLN_PRIVACY_CONTACT_EMAIL`, `MLN_INQUIRY_RETENTION_DAYS`.
- Optional initial Super Administrator bootstrap: `MLN_INITIAL_SUPER_ADMIN_EMAIL`. Do not enable public sign-up.

These names are a setup reference only. Do not paste secrets into this document, PR text, chat, or browser-visible fields.

## December 6 review status

Technical evidence is ready for an internal walkthrough. Management decisions remain open for official copy and claims, media rights, public contacts, content approvers, privacy and inquiry handling, infrastructure ownership and launch authority. Record decisions and approvers here after the review.
