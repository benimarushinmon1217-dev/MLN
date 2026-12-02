# Modern Life Network Incorporated public website

The public-facing website for Modern Life Network Incorporated (MLN), built with the Next.js App Router, React, TypeScript, and Tailwind CSS.

Official tagline: “We make LIFE easier”.

This is a public website only. MLN IT owns the existing member system, including accounts, authentication, member data, APIs, dashboards, and infrastructure. This project does not recreate or replace it. Member Login and Sign Up remain disabled until MLN IT supplies approved destinations.

A public-content CMS is separate from the member system. A provider-neutral headless CMS architecture is documented for review, but its provider and operational requirements are undecided; no CMS, database, or content-management functionality is implemented.

## Run locally

Use Node.js `>=20.9.0` and npm:

```powershell
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm run lint` and `npm run build` to validate changes. The production server can be started locally with `npm run start` after building.

## Environment variables

| Variable | Purpose | Status |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Approved HTTPS origin used for canonical metadata and sitemap URLs. Configure before the production build; `/sitemap.xml` fails explicitly if it is missing. | Required for production SEO/crawler output; value not supplied. |
| `NEXT_PUBLIC_MLN_MEMBER_LOGIN_URL` | Approved HTTPS destination owned by MLN IT. | Optional; Login remains unavailable when unset. |
| `NEXT_PUBLIC_MLN_SIGNUP_URL` | Approved HTTPS destination owned by MLN IT. | Optional; Sign Up remains unavailable when unset. |

Do not guess a production origin or member-system destination. These values are public configuration, not secrets; never put credentials or tokens in `NEXT_PUBLIC_*` variables. Do not commit `.env` files.

## Public pages and interactions

- `/` — Homepage with company overview, products, services, and bulletin previews.
- `/about` — Company information with clearly identified pending-content sections.
- `/products` and `/products/[slug]` — Product listing and data-driven detail pages.
- `/services` — Service listing with entries identified as samples.
- `/bulletin` and `/bulletin/[slug]` — Public Bulletin Board with category filtering and data-driven detail pages.
- `/contact` — Pending contact details and a browser-validated, UI-only inquiry form.
- `/robots.txt` and `/sitemap.xml` — Crawler endpoints; sitemap output requires `NEXT_PUBLIC_SITE_URL`.

The shared responsive navigation marks the current route, and the mobile menu supports keyboard dismissal. Bulletin category filtering updates the displayed entries and result count. The contact form validates Name, Email, Subject, and Message but does not send, email, or store submissions. Product and bulletin detail routes return not found for unknown slugs. Member entry points stay unavailable until their approved URLs are configured.

## Content and architecture

- `src/app/` contains App Router pages, metadata/crawler routes, root layout, and global styles.
- `src/components/layout/` contains the shared header, responsive navigation, member entry points, branding placeholder, and footer.
- `src/components/home/`, `src/components/bulletin/`, and `src/components/contact/` contain reusable cards/sections and the bulletin/contact interactions.
- `src/components/ui/` contains shared design primitives.
- `src/content/` contains the current local, typed content and clearly marked placeholders or demo entries.
- `src/types/content.ts` defines the public content models; `src/lib/content-source.ts` exposes them through the async `PublicContentSource` boundary. The local adapter currently supplies navigation and page/listing content. No CMS adapter is connected.
- `docs/cms-integration-plan.md` records the provider-neutral architecture recommendation and approval gates; no provider is selected.
- `docs/content-readiness-checklist.md` lists the approved copy, assets, and content still required before launch.
- `docs/contact-email-integration-plan.md` specifies a future inquiry-email flow; the current form remains UI-only.
- `docs/phase-3-implementation-report.md` and `docs/visual-qa-report.md` record this refinement pass and its verification.
- `docs/deployment-readiness.md` and `docs/performance-review.md` cover production configuration and measured/unmeasured performance considerations.

Official company facts, product/service details, real bulletin entries, public contact details, and approved imagery have not all been supplied. No official logo artwork is present; use only the official MLN logo asset when provided, and keep the identified placeholder until then. Do not treat demo content as factual or publish it as official.

## Build and deployment

The project keeps its existing Next.js App Router, TypeScript, Tailwind CSS, npm, and Vercel-compatible setup. No package was added for the redesign. For local production verification:

```powershell
npm ci
npm run lint
npm run build
npm run start
```

Production deployment is not configured or authorized. Before launch, MLN must approve the public origin and ownership, provide final content/assets/contact details, and set the approved environment variables. See [Deployment Readiness](./docs/deployment-readiness.md) for the pre-launch checklist.
