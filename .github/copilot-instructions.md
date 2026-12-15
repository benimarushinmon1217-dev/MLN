# Modern Life Network Incorporated public website

This file aligns GitHub Copilot and other repository agents with [AGENTS.md](../AGENTS.md). When anything conflicts, [AGENTS.md](../AGENTS.md) is authoritative.

## Project identity

- This repository contains the public-facing corporate showroom for Modern Life Network Incorporated (MLN) (`benimarushinmon1217-dev/MLN`).
- The official tagline is “We make LIFE easier”.
- Treat the official MLN logo asset (`public/images/mln-mark-transparent.webp` / `public/images/mln-mark-compact.webp`) as the only logo source. Never approximate, redraw, or replace it with text, initials, or CSS. If an asset is unavailable, use a clearly identified placeholder.

## Architecture and project boundaries

- **Active public architecture:** Next.js App Router static HTML export (`output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`) rendered from local typed/validated content in `src/content/approved.json` and exported to `out/` for Cloudflare Pages static hosting.
- **No public backend:** The active showroom has no backend runtime, database, administrative runtime, authentication, SMTP, or online inquiry collection. Historical CMS, Supabase, Vercel, and Sprint 2–3 deployment documents remain only as project history.
- **ATLAS Content Studio (`studio/`):** A separately launched, loopback-only local authoring tool. Drafts, uploads, credentials, operation records, and backups stay outside public source and `out/` export directories. See `docs/atlas/README.md`.
- **Private MLN member system:** MLN IT owns the existing private member system, accounts, authentication, member database, backend, dashboard, APIs, SSO, and infrastructure. Never recreate or connect member authentication or member data stores here.

## Technology and implementation

- Read the installed Next.js documentation under `node_modules/next/dist/docs/` before changing Next.js code (per `AGENTS.md`).
- Keep mostly static markup with focused, accessible, responsive client components. Keep scroll native and preserve core content access with reduced motion or without JavaScript.
- Keep internal links compatible with static directory indexes (`trailingSlash: true`).
- Keep public media referenced by approved content or registered in `scripts/public-files.mjs`.
- Reuse installed dependencies (`package-lock.json`); add packages only when justified and approved.
- Never commit secrets, credentials, `.env.local`, `.atlas/`, `.next/`, `.test-dist/`, or `out/`.

## Visual direction and content rules

- Preserve the established APEX dark/light theme parity, corporate blue/silver/gold accents, restrained SVG kinetic geometry, and accessible contrast.
- Do not invent company history, mission, vision, products, services, electrical specifications, prices, certifications, warranties, achievements, testimonials, statistics, addresses, contact details, legal policies, or performance claims.
- Clearly mark demo, sample, and concept material. Replace provisional content only with owner-approved MLN records.

## Working, verification, and release gates

- Implement only the authorized scope. Preserve existing uncommitted work and unrelated changes unless explicitly instructed otherwise.
- Run `npm run lint`, `npm run typecheck`, `npm test` (with `ATLAS_TEST_FFMPEG` set when testing FFmpeg transcodes), `npm run build:preview`, `npm run inspect:export -- --preview`, `npm run verify:http`, and `npm run verify:browser`.
- Use `npm run build:preview` for local previews; use `npm run build:release` only with the owner-approved HTTPS `.com` origin in `NEXT_PUBLIC_SITE_URL`.
- Remote pushes, DNS changes, Cloudflare Pages setup, official content publication, and production deployment require explicit owner authorization separate from technical verification.
- Follow the 12-step GitHub engineering workflow in `AGENTS.md` and `CONTRIBUTING.md` (isolated worktrees from `origin/main`, tracking issues, atomic commits, pre-PR confidentiality screening, owner-authorized merges, and contribution metric reporting) integrated with `docs/command-center/`.
