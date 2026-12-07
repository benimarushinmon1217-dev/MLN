# MLN Developer Handover

## Repository baseline

- Framework: Next.js App Router `16.4.6`, React `19.3.0`, TypeScript, Tailwind CSS `4.3.3`.
- Package manager: npm; `package-lock.json` is canonical.
- Scripts: `npm run dev`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, `npm run start`.
- Current Sprint 3 branch and commit are recorded in `docs/sprint-3-execution-ledger.md` and `docs/sprint-3-final-handoff.md`.
- Before changing Next.js code, read the applicable guide under `node_modules/next/dist/docs/`; `AGENTS.md` notes this version has breaking changes.

## Architecture map

- `src/app/`: public routes, CMS routes, API handlers, metadata and crawler routes.
- `src/components/`: shared site, home, contact and admin components.
- `src/lib/cms/`: auth, roles, workflow, media, audit, validation and cache invalidation.
- `src/lib/inquiries/`: inquiry validation, service, rate limiting and retry state machine.
- `src/lib/supabase/`: public/server/admin clients. Administrative client is server-only.
- `supabase/migrations/`: versioned schema and RLS SQL; inspect history before any migration.
- `tests/cms.test.ts`: current Node test suite.

## Environment names (values intentionally omitted)

See `.env.example`, `docs/management-approval-checklist.md`, and `docs/phase-4b-cms-foundation.md`. Public keys use `NEXT_PUBLIC_`; `SUPABASE_SECRET_KEY` must remain server-only. Inquiry mail and approved privacy inputs are separate and currently not configured in the local checkout. Never copy `.env.local` into Git or expose its values.

## Safety boundaries

Preview should use only the development Supabase project; Production uses the separately managed production project. Owner confirmation is configuration evidence, not runtime proof. No production Supabase, DNS, `release/production`, hosted migrations, real emails, or MLN IT member system is in scope without separate authorization. Do not disable deployment protection or merge the Sprint 3 PR.

## Current known limitations

Main Preview’s authenticated CMS and runtime database association remain unverified. The inquiry service is inactive without approved business/privacy configuration. Production-mode local ISR returns stale-while-revalidate responses, but mutation invalidation, hosted scheduled freshness, formal accessibility, and Lighthouse metrics remain open.
