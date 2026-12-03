# Modern Life Network public website

The public-facing website for Modern Life Network Incorporated (MLN), built with Next.js App Router, React, TypeScript, and CSS. The public site is independent of the unfinished membership, networking, and internal IT systems.

## Run locally

Use Node.js `>=20.9.0` and npm:

```powershell
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm run lint`, `npm run test`, and `npm run build` to validate changes.

## Public website

- `/`, `/about`, `/products`, `/products/[slug]`, `/services`, `/bulletin`, `/bulletin/[slug]`, and `/contact` are public pages.
- Products and bulletins use local, approved Phase 4A content until the CMS is enabled. With an MLN-owned Supabase project configured and `MLN_PUBLIC_CMS_ENABLED=true`, those listings use published CMS records; services remain static local content.
- The Contact inquiry form remains inactive until Supabase, MLN-approved privacy wording/retention, SMTP, and the company notification inbox are configured. It never sends data to a client-side email service.
- Member Login and Sign Up remain visible and disabled until MLN IT enables the official member portal. This project does not create member accounts, private member records, dashboards, APIs, or authentication.

## CMS and Supabase

Phase 4B adds a protected, invitation-only `/admin` workspace for bulletins, products, media, staff roles, review, scheduling, publishing, archiving, and database audit history. Services remain static local content. Public content, customer inquiries, and future MLN IT/member data remain separate. The initial Super Administrator must be bootstrapped into an MLN-owned Supabase project after the migrations are verified.

See:

- [Phase 4B implementation and setup handover](./docs/phase-4b-cms-foundation.md)
- [CMS integration boundaries](./docs/cms-integration-plan.md)
- [Contact inquiry and privacy setup](./docs/contact-email-integration-plan.md)
- [Phase 4A integrated company content](./docs/phase-4a-content-integration.md)

No MLN-owned Supabase project, public domain, SMTP sender/inbox, initial administrator email, or approved inquiry privacy notice was provided. The project has not been connected to an unrelated provider account, deployed, committed, or pushed.

## Environment configuration

Copy `.env.example` to a local ignored `.env.local` only when you have the approved MLN values. Public keys belong only in `NEXT_PUBLIC_*` variables. The Supabase secret key and SMTP credentials must remain server-only. Do not commit `.env` files, credentials, or tokens. Do not enable `MLN_PUBLIC_CMS_ENABLED` before applying both migrations and reviewing the seeded product records.

## Checks

```powershell
npm run lint
npm run test
npm run build
```

`npm run cms:bootstrap` is an MLN-owner setup action: it requires the MLN project’s server-only secret, an approved initial staff email, and completed migrations. It was not run in this task.
