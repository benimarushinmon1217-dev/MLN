# Modern Life Network Incorporated public website

The public-facing website for Modern Life Network Incorporated (MLN), built with the Next.js App Router, TypeScript, and Tailwind CSS.

Official tagline: “We make LIFE easier”.

This is a separate public website project. MLN IT remains responsible for the existing member system, including accounts, authentication, member data, APIs, and infrastructure. Future Member Login and Sign Up entry points will connect to that system when the integration method and URLs are finalized; this project does not recreate or replace it.

A public-content CMS is planned separately from the member system. Its provider, architecture, and database requirements are not finalized, and no CMS or database is implemented here.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm run build` to verify a production build.

## Public pages

- `/` — Homepage
- `/about` — Company information with clearly marked placeholders
- `/products` — Product listing
- `/products/electric-current-correctors` — Product detail placeholder
- `/services` — Service listing with sample-only entries
- `/bulletin` — Public Bulletin Board with category filtering
- `/bulletin/[slug]` — Sample bulletin detail pages
- `/contact` — Contact placeholders and a client-validated, UI-only inquiry form

The contact form does not send or store information. Official company content, contact information, imagery, and member-system destinations must be supplied by MLN before publication or integration.

## Project structure

- `src/app/` contains the homepage, root layout, global design tokens/styles, and App Router pages.
- `src/components/layout/` contains the shared website header, responsive navigation, branding placeholder, member entry points, and footer.
- `src/components/home/` contains reusable homepage sections and cards, including shared product, service, and bulletin cards.
- `src/components/bulletin/` and `src/components/contact/` contain the interactive bulletin filter and UI-only contact form.
- `src/components/ui/` contains shared design-system primitives and page headings.
- `src/content/` contains clearly marked placeholder company, product, service, and bulletin content.
- `src/types/` contains shared content models.
- `.github/copilot-instructions.md` records permanent project-specific implementation boundaries.
- `next.config.ts` contains the Next.js configuration.
- `tsconfig.json` contains strict TypeScript settings and the `@/*` source alias.
- `eslint.config.mjs` contains the ESLint configuration.

Member entry destinations can be configured later through `NEXT_PUBLIC_MLN_MEMBER_LOGIN_URL` and `NEXT_PUBLIC_MLN_SIGNUP_URL`. Until MLN IT provides approved URLs, the Login and Sign Up controls stay disabled. Do not configure speculative destinations.

Pages use clearly identified placeholder or demo content where official information has not been supplied. No CMS, database, authentication, member system, API, form submission, or member-system integration is included. No logo artwork is present in the workspace; use the official logo asset when it becomes available rather than recreating it.

The project uses standard Next.js deployment output and is compatible with Vercel.

For production environment requirements, ownership, and launch blockers, see [Deployment Readiness](./docs/deployment-readiness.md).
