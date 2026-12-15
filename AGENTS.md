# AGENTS.md — Modern Life Network Incorporated

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Current project

MLN is a public corporate showroom in benimarushinmon1217-dev/MLN. The active architecture is a Next.js App Router static export. Local files in src/content supply the site at build time. Cloudflare Pages can serve out/ as static files.

Keep the PHP 90,000 project budget target and domain-only recurring infrastructure objective in view. Preserve company branding, source assets, and approved content. Mark sample announcements and concepts appropriately. Confirm technical specifications, company claims, contact details, and any placeholder material with MLN before publication.

## Engineering and verification

- Keep mostly static markup with small interactive client components. Keep scroll native and preserve access to all content with reduced motion or without JavaScript.
- Keep internal links compatible with the static export's directory indexes. Verify direct navigation and missing URLs using a plain static server.
- Run lint, type checking, automated tests, the production export, and browser checks appropriate to the work. Record measured outcomes and any limitations.
- Use `npm run build:preview` for ordinary previews. For releases use `npm run build:release` with the owner-approved HTTPS .com origin in `NEXT_PUBLIC_SITE_URL`. Serve only a successful `out/` export.
- Keep public media referenced by approved content or by the static asset inventory in `scripts/public-files.mjs`. Verify generated headers, crawler directives, and private-path absence with `npm run verify:http`.
- Keep source edits focused. Preserve uncommitted work and unrelated changes. Keep secrets and generated output out of Git.

## Boundaries

The active showroom has no backend runtime, database, administrative workspace, authentication, SMTP, or online inquiry collection. Historical CMS, Supabase, deployment, and acceptance documents describe superseded work. They remain available for project history.

ATLAS Content Studio is a separately launched, loopback-only application in `studio/`. The public build reads only approved content. Keep drafts, uploads, credentials, operation records, and backups outside public source and export directories. Follow the local Studio guide in `docs/atlas/README.md` for publication and recovery verification.

Keep the private MLN member system separate. Hosted resources, DNS, production branches, deployment, publishing official content, and purchasing services require explicit owner approval. Treat technical acceptance, company content approval, and public launch authorization as separate decisions.

## GitHub Engineering Workflow

This repository integrates GitHub issue/PR traceability with `docs/command-center/` master governance (`CONTRIBUTING.md`, `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`). For every future substantial engineering mission (Antigravity, Codex, or other agents):

1. Inspect repository state, `origin/main`, and `docs/command-center/MASTER_ROADMAP.md` (respecting the ATLAS Development Freeze Policy).
2. Identify genuine engineering deliverables.
3. Create or reuse a relevant GitHub Issue (`.github/ISSUE_TEMPLATE/engineering-mission.yml` or `bug-report.yml`).
4. Establish an isolated feature/engineering branch in a dedicated worktree from `origin/main` without modifying the local operator workspace.
5. Implement independently reviewable changes.
6. Produce meaningful atomic commits.
7. Run relevant local verification (`lint`, `typecheck`, `npm test`, `verify:release -- --preview`, and browser/security checks as applicable).
8. Screen the complete diff for secrets, owner-pending content, draft media, and `.atlas/` state, then push only approved, non-confidential changes.
9. Create a documented pull request targeting `main` (`.github/PULL_REQUEST_TEMPLATE.md`) linking the tracking issue.
10. Report verification results, CI status, deployment safety, and merge readiness.
11. Merge only with explicit owner authorization and satisfied repository requirements (never force push or bypass checks).
12. Record contribution metrics (issue IDs, commit SHAs, PR URL/status) in mission completion reports and `docs/command-center/MISSION_REGISTRY.md`.

Never manufacture synthetic commits, issues, PRs, collaborators, stars, or discussion activity, and never enable GitHub Discussions or change repository visibility without owner approval.
