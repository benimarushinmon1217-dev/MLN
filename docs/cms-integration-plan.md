# MLN Public-Content CMS Integration Plan

**Status:** Proposal only — a provider-neutral architecture is recommended for review; no provider or implementation has been approved.
**Scope:** Public website content only. This plan does not authorize implementation.

## 1. Goals and boundaries

Allow authorized MLN personnel to manage public website content, including announcements, events, promotions, accomplishments, company news, product launches, service updates, products, services, and approved company-page copy. The CMS must remain independent of MLN's existing member system.

The CMS must not store or manage member accounts, credentials, private member data, member dashboards, or member APIs. CMS staff identities and permissions belong only to the chosen CMS and its approved identity provider.

“Self-managed” here means MLN personnel can manage publication content. It does not by itself decide whether CMS infrastructure is vendor-hosted or self-hosted.

## 2. Architecture options

| Option | Advantages | Disadvantages | Relative complexity |
|---|---|---|---|
| Managed headless CMS | Lowest infrastructure burden; editorial UI, roles, media, APIs, previews, and webhooks may be available; integrates with the existing Next.js content-source boundary. | Vendor dependency, plan limits and recurring fees, data/API portability varies, vendor security and residency terms require review. | Medium |
| Self-hosted headless CMS | MLN can control hosting, data location, upgrades, backups, and network access; CMS content API can be consumed by the existing site. | MLN must operate the application, database, media storage, upgrades, monitoring, backups, access controls, and recovery. | High |
| Git-based editorial CMS | Content changes can be versioned and reviewed in Git; can be comparatively simple for a small editorial team. | Editing and publishing are coupled to repository workflows; media, scheduling, granular permissions, and nontechnical operations may be limited or provider-specific. | Low–medium initially; medium as editorial needs grow |

### Recommended target architecture (provider-neutral)

Use a separate headless CMS for public content, connected to the existing Next.js site through a server-side adapter implementing `PublicContentSource`. Keep CMS response shapes and credentials behind that adapter; validate returned content before passing it to presentation components. The CMS owns editorial accounts, approval workflow, publication state, and media. The public website consumes only approved published records.

```text
MLN editors → CMS editorial workflow → server-only content adapter
                                      → validated public models
                                      → Next.js server-rendered pages
```

Keep the CMS and its identities completely separate from the member system. Use provider webhooks only for authenticated cache invalidation after publication; do not make privileged CMS credentials available to browser code. Keep the existing local adapter for development until a provider and fallback policy are approved.

For procurement, evaluate a managed headless CMS first to compare editorial workflow and ongoing operational effort, then compare it with self-hosting against MLN's requirements for data residency, identity, operational ownership, recovery, and total cost. This is a decision framework, not a selection or endorsement. Do not create an account, contract, CMS project, database, or integration until MLN approves the provider, hosting ownership, and security review.

A Git-based editorial option remains a fallback if MLN prefers repository-backed publishing and the workflow does not require stronger scheduling, media, or role capabilities.

## 3. Content models

Use stable IDs, human-readable unique slugs, timestamps, explicit publication state, and validated references. Exact schemas should be finalized against the selected CMS.

### Shared publication fields

- ID, slug, title, summary/excerpt, and structured rich-text body
- Content type/category and optional tags
- Status: draft, published, unpublished; optionally archived
- Created/updated timestamps and editor identity/audit trail
- Publish-at and optional unpublish-at timestamps in UTC, with an explicit editorial timezone in the UI
- Featured flag and optional feature start/end windows
- Related image/document references with required alt text for informative images
- Optional SEO title/description, falling back to approved page/content copy

### Content-specific fields

- **Bulletin/public post:** category (announcement, event, promotion, company news, accomplishment, product launch, service update, other), body, featured flag, publication schedule, optional event start/end and location only when approved, related product/service, media/documents.
- **Product:** name, slug, category, approved summary/body, images and alt text, optional approved specification fields, document attachments, publication state. Do not create claims or field values absent from MLN-approved material.
- **Service:** name, slug, approved summary/body, optional related media, publication state.
- **Company page content:** approved overview, history, mission, vision, values, leadership and highlights as independent optional fields/sections; omit empty or unapproved sections.
- **Contact information singleton:** only MLN-approved phone, email, address, hours, and social links. Do not require optional fields to be populated.
- **Media asset:** file, MIME type, byte size, dimensions, checksum, alt text, caption/credit/rights fields as required by MLN policy, owner, upload timestamp, and references.

Existing sample data must not be imported as published or treated as factual. It should remain local demonstration content or be removed from production CMS fixtures.

The current local TypeScript models are application inputs, not an approved CMS schema. A product detail currently receives `name`, `slug`, `shortDescription`, `category`, optional image/CTA, and `isPlaceholder`; a bulletin detail receives `title`, `slug`, `category`, `publicationDate`, `shortDescription`, optional image/CTA, and `featured`/`isDemo` flags. These routes render only the supplied summary and placeholder state; a full rich-text body or technical specification model is not implemented because approved content and requirements are not available.

## 4. Roles and permissions

Suggested role model for approval:

- **Administrator:** manage CMS configuration, roles, schemas, and publication permissions.
- **Editor:** create/edit drafts and upload media; cannot change roles or publish unless separately granted.
- **Publisher/approver:** review, publish, unpublish, feature, and schedule approved content.
- **Read-only reviewer:** view content and workflow state without editing.

Use least privilege, named individual accounts, MFA, audit logs, prompt account removal, and a documented recovery/admin process. MLN must decide role owners, separation-of-duties requirements, and whether an external identity provider is required.

## 5. Media requirements

- Permit only approved file types; validate extension, MIME type, signature, dimensions, and size server-side.
- Scan uploads for malware if supported by MLN policy/provider.
- Store media in the CMS or an approved object-storage service; do not commit uploaded production media to the application repository.
- Generate responsive renditions and modern formats where supported; keep original/credit metadata as required.
- Require alt text for meaningful images; allow empty alt text only for decorative media.
- Restrict document types and downloads; do not assume public documents are safe to embed inline.
- Define retention, replacement, deletion, rights/consent, and backup policies.
- Limit the website image optimizer to approved trusted domains when remote images are chosen.

## 6. Editorial and publishing workflow

1. Editor creates a draft and completes required metadata.
2. CMS validates fields, slug uniqueness, category, media, alt text, and schedule.
3. Reviewer approves or returns the draft with feedback.
4. Publisher publishes immediately or schedules publication.
5. Public website fetches only published content whose publication window is active.
6. Unpublish removes public visibility and invalidates affected page/data caches.
7. Deletion should first follow MLN retention and audit requirements; decide whether it is soft-delete/archive followed by approved permanent deletion.

Draft and unpublished content must not leak through public APIs, search, metadata, feeds, sitemap, preview links, or cache. Preview mode should require short-lived, authenticated, non-indexable access.

## 7. Scheduling and featured content

- Store timestamps in UTC; present and edit schedules in a selected MLN editorial timezone.
- Define behavior for daylight-saving changes, missed schedules, retries, and publish/unpublish transitions.
- Prefer CMS-native scheduling if approved; otherwise use a reliable scheduler/webhook with idempotent handlers and monitoring.
- Feature state should include optional time bounds and a deterministic fallback order when multiple posts are featured.
- Expired, unpublished, or future content must not appear in public listings or sitemap.

## 8. Website integration

Use the existing typed `PublicContentSource` boundary in `src/lib/content-source.ts`. It currently has a local adapter for page, listing, item, and navigation content; the shared server-rendered header/footer obtain navigation through `getNavigation()`, then pass those items to the route-aware navigation UI. After approval, implement a CMS-backed adapter that returns validated page/product/service/bulletin/navigation models; keep presentation components independent of vendor response shapes.

- Fetch content server-side; never expose privileged CMS tokens in browser bundles or `NEXT_PUBLIC_*` variables.
- Use a read-only public token only if the selected CMS requires it and MLN approves the exposure model; otherwise proxy through server-side access.
- Use revalidation tags/paths or a bounded cache TTL. Any publish webhook must be authenticated, signature-verified, replay-resistant, and restricted to known paths/tags.
- Keep preview fetching separately protected and no-index.
- Validate CMS responses at the boundary, handle unavailable/malformed responses explicitly, and provide an approved, deliberate failure/empty-content experience.
- Never return drafts merely to hide them in the UI.
- Retain the local content adapter for tests/development only if it cannot be confused with production content.

## 9. Migration

1. MLN supplies and approves authoritative copy, categories, slugs, dates, images, rights, and publication state.
2. Inventory existing `src/content/` records and page copy.
3. Map each approved record to the finalized schema; preserve stable URLs or document redirects.
4. Do not migrate sample placeholder announcements/services as real published content.
5. Import first into a non-production environment, compare counts and rendered pages, check links/media/alt text, and obtain editorial sign-off.
6. Plan freeze/cutover, rollback, and post-migration reconciliation before production changes.

## 10. Security, privacy, and recovery

- Provider threat model and security review before selection; review data processing, residency, subprocessors, incident response, and contractual terms.
- Separate CMS tenancy and roles from the member system; no shared member credentials or private member APIs.
- MFA, least privilege, audit logs, credential rotation, and secure administrative access.
- Secrets in the deployment platform's encrypted environment configuration or approved secret manager; never in source control, client bundles, screenshots, or logs.
- Server-side schema validation, safe rich-text rendering/sanitization, upload controls, CSRF protections for state-changing endpoints, rate limits, and webhook signature verification.
- HTTPS, restrictive content/security headers, dependency update process, monitoring, and alerting.
- Back up database/content and media together; encrypt backups, restrict access, test restoration, and define retention, RPO/RTO, and ownership with MLN IT.
- Document access revocation, provider outage, compromised account, data export, and disaster-recovery procedures.

## 11. Maintenance and complexity

- **Managed headless:** medium implementation effort; ongoing editorial/schema management and vendor/account review, less infrastructure operation.
- **Self-hosted:** high implementation/operations effort; MLN must own patching, monitoring, backups, restore drills, uptime, database and storage capacity, and incident response.
- **Git-based:** lower initial schema/API effort, but may impose operational burden on content editors and require custom workflow for scheduling/roles/media.

Recurring pricing was **not researched** for this plan; no cost estimates are asserted. Request current provider quotes and compare plan limits, user seats, API usage, media/storage, environments, bandwidth, support, tax, hosting, backups, and labor.

## 12. Decisions and approval gates

Before any CMS implementation, MLN must approve:

1. CMS provider and hosting/account owner.
2. Managed versus self-hosted versus Git-based architecture.
3. Authentication/identity provider, MFA, roles, and publishing permissions.
4. Final content schemas and required/optional fields.
5. Media storage, accepted formats/sizes, rights, and malware scanning.
6. Scheduling timezone, workflow, feature rules, and deletion/retention policy.
7. Preview, public read access, caching/revalidation and outage behavior.
8. Secret ownership and deployment environment names/values.
9. Migration plan and which approved content is production-ready.
10. Backup, recovery, monitoring, data residency, and recurring budget.

No CMS, database, account, credential, or provider has been created or selected as part of this planning task.
