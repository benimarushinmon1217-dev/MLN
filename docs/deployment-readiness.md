# MLN Public Website — Deployment Readiness

**Target:** Vercel, with the production project/domain under MLN ownership
**Status:** Prepared for a future authorized deployment; not deployed

## Current verification

- Production build: `npm run build` — passed locally.
- Lint: `npm run lint` — passed.
- Next.js route output includes Home, About, Products, product detail, Services, Bulletin Board, bulletin detail, and Contact.
- Installed Next.js requires Node.js `>=20.9.0`; use a supported Vercel Node runtime at or above this version.
- The existing Next.js configuration uses the standard Vercel-compatible App Router output. No custom `vercel.json` is currently required.
- No production account, project, domain, GitHub remote, or deployment was configured.

## Build and verification commands

Run from the project root:

```powershell
npm ci
npm run lint
npm run build
npm run start
```

Vercel can use the repository's existing npm scripts/default Next.js build detection. Confirm the selected Node.js runtime and run lint/build in CI before production promotion.

## Environment variables

| Variable | Required when | Value/handling |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Before production metadata/canonical/sitemap activation | The final MLN-approved HTTPS origin, without a guessed domain. Set for the build and runtime environment. This is public configuration, not a secret. |
| `NEXT_PUBLIC_MLN_MEMBER_LOGIN_URL` | Only after MLN IT approves the destination | Absolute HTTPS URL. Optional while pending; the Login control remains disabled if unset. |
| `NEXT_PUBLIC_MLN_SIGNUP_URL` | Only after MLN IT approves the destination | Absolute HTTPS URL. Optional while pending; the Sign Up control remains disabled if unset. |

No CMS variables are currently defined because no CMS provider or implementation is approved. Do not put credentials in any `NEXT_PUBLIC_*` variable. Do not commit `.env` files; the repository ignores `.env*`.

## Asset and route checks

- No `public/` asset directory or official logo/photo assets were supplied. UI placeholders are intentional. Replace them only with approved MLN assets.
- Next Image optimization is enabled for local images. If CMS/remote image hosting is later approved, configure a narrow allowlist for its host; do not allow arbitrary remote hosts.
- Current local content includes sample records. Replace or suppress demo-only records before representing the content as official.
- Validate the final domain, HTTPS redirect, canonical metadata, sitemap, robots output, and social-sharing previews after setting the approved site URL.

## Ownership and access

- MLN should own the Vercel production account/project, domain registration/DNS, and GitHub organization/repository.
- Grant the developer only the access needed for implementation and deployment, using MLN-managed identities and least privilege.
- Use separate Preview and Production environment scopes; verify the exact values before promotion.
- Configure monitoring, deployment notifications, rollback permissions, and billing ownership with MLN.

## Launch blockers / approvals

1. MLN must approve and control the final domain and production Vercel/GitHub ownership.
2. Set `NEXT_PUBLIC_SITE_URL` to the approved HTTPS origin before building/promoting production.
3. Supply the official logo, approved company/product/service content, and contact information.
4. MLN IT must supply the Login/Sign Up HTTPS URLs if those entry points should be enabled.
5. CMS provider/architecture remains undecided. CMS administration/content integration must not be deployed until its separate approval gate is satisfied.
6. Explicit authorization is required before creating/configuring production accounts, changing DNS, or deploying.

This document is operational preparation only. No account, domain, external service, or production deployment was touched.
