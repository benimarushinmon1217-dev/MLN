# MLN Public Website — Deployment Readiness

**Target:** Vercel, with the production project/domain under MLN ownership

**Status:** Prepared for future authorized deployment; not deployed

## Current project and verification

- The active redesign work is on `feature/mls-premium-ui-redesign`, tracking `origin/feature/mls-premium-ui-redesign`. Do not switch to or modify `main`.
- The existing GitHub remote is configured. No production Vercel project, production domain, DNS change, or deployment has been configured.
- The application uses the existing Next.js App Router output and remains Vercel-compatible; no custom `vercel.json` is required for the current setup.
- Installed Next.js requires Node.js `>=20.9.0`; select a supported Vercel Node runtime at or above this version.
- `npm run lint` and `npm run build` are the local validation commands. The phase-specific results are recorded in [qa-report.md](./qa-report.md).

## Build and verification commands

Run from the project root:

```powershell
npm ci
npm run lint
npm run build
npm run start
```

Vercel can use the existing npm scripts and standard Next.js build detection. Confirm the selected Node.js runtime and run lint/build in CI before production promotion.

## Environment variables

| Variable | Required when | Value/handling |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Before the production build and metadata/canonical/sitemap activation | The MLN-approved HTTPS origin only, with no path, query, or credentials. Set it in the Vercel project's Environment Variables for the intended Preview/Production scopes before building. It is public configuration, not a secret; do not guess the value. |
| `NEXT_PUBLIC_MLN_MEMBER_LOGIN_URL` | Only after MLN IT approves the destination | Absolute HTTPS URL. Optional while pending; Login stays unavailable if unset. |
| `NEXT_PUBLIC_MLN_SIGNUP_URL` | Only after MLN IT approves the destination | Absolute HTTPS URL. Optional while pending; Sign Up stays unavailable if unset. |

`/sitemap.xml` intentionally fails explicitly when `NEXT_PUBLIC_SITE_URL` is unset; `/robots.txt` omits its sitemap reference in that case. No CMS variables are defined because no CMS provider or implementation is approved. Never put credentials in any `NEXT_PUBLIC_*` variable. Do not commit `.env` files; the repository ignores `.env*`.

Before a production build, MLN must confirm the approved HTTPS origin and Vercel project ownership. Configure that exact origin in the Vercel project's environment settings, select the correct deployment scopes, and rebuild so canonical metadata and sitemap URLs use the approved value. Verify `/sitemap.xml`, `/robots.txt`, canonical URLs, and social metadata against the resulting Preview deployment before any separately authorized production promotion. The reserved `.test` origin used for local QA is not a production value.

## Content, assets, and routes

- No official logo or photo assets are present. Placeholders are intentional; replace them only with approved MLN assets.
- Product and bulletin detail routes are generated from the local content collections. Placeholder product and demo bulletin details are `noindex` and excluded from the sitemap.
- Current product/service/bulletin entries are placeholders or samples. Replace or suppress demo-only records before representing any content as official.
- Product and bulletin components use Next Image optimization with responsive `sizes`. If a CMS or remote image host is later approved, configure a narrow allowlist rather than arbitrary remote access.
- Validate the final domain, HTTPS behavior, canonical metadata, sitemap, robots output, and social-sharing previews after setting the approved site URL.

## Ownership and access

- MLN should own the Vercel production account/project, domain registration/DNS, and GitHub organization/repository.
- Grant only the access needed for implementation/deployment, using MLN-managed identities and least privilege.
- Use separate Preview and Production environment scopes; verify exact values before promotion.
- Configure monitoring, deployment notifications, rollback permissions, and billing ownership with MLN.

## Launch blockers and approvals

1. MLN must approve and control the final domain and production Vercel/GitHub ownership.
2. Set `NEXT_PUBLIC_SITE_URL` to the approved HTTPS origin before building/promoting production.
3. Supply the official logo, approved company/product/service content, public contact information, real bulletin entries, and any approved imagery.
4. MLN IT must provide approved Login/Sign Up destinations before those entry points are enabled.
5. CMS provider/architecture remains undecided. CMS administration/content integration must not be deployed until its separate approval gate is satisfied.
6. Explicit authorization is required before creating/configuring production accounts, changing DNS, pushing or deploying.

This document is operational preparation only. No account, domain, external service, DNS configuration, or production deployment was touched.

For remaining approved content and image requirements, see [Content Readiness](./content-readiness-checklist.md). For the contact form's future integration gates, see [Contact Email Integration](./contact-email-integration-plan.md).
