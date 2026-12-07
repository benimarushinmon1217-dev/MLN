# Resume Sprint 3 After Owner Actions

Copy the prompt below into Codex after completing the owner checklist. Add only non-secret facts about which action IDs are complete and what outcome you observed. Never share passwords, magic links, codes, cookies, API keys, or customer data.

```text
Continue MLN Sprint 3 from the existing repository and branch; do not restart or repeat completed work.

Repository: benimarushinmon1217-dev/MLN
Branch: codex/sprint-3-ceo-review
Latest verified source checkpoint: 5007b2d5ead0be238ebfe2d36137500b5e4e6ab9
Latest verified pushed checkpoint at handoff: 0e875fac3b02a43d07ce843880774934982f8e89
Draft PR #3: https://github.com/benimarushinmon1217-dev/MLN/pull/3
Sprint 3 Preview alias: https://mln-public-website-review-git-codex-sprint-3-ba4b92-helios-1217.vercel.app/
Before continuing, run `git status --short --branch` and `git rev-parse HEAD`; preserve the exact current tree and verify the live PR head because later handoff-only commits can advance it.
Sprint 2 consolidated main baseline: abc9e23d488dc6ae8cda6ed0349157e3f2834b58
Sprint 2 release tag: v0.2.0-rc.1 (do not change)
Production branch: release/production at prior verified SHA 4234408505b13b161b87b924c87cabc1c6248c32
Development Supabase ref: gmyjoupodijucedxhfgs
Restricted production Supabase ref: kzeihwfkefdsalimbrkq

Read docs/sprint-3-execution-ledger.md, docs/OWNER-ACTIONS-ON-RETURN.md, docs/sprint-3-ceo-review.md, docs/sprint-3-final-handoff.md, and the relevant source/docs before continuing. Verify the actual branch, commit, tree, remote refs, tag, PR, and Vercel checks first. Preserve all work and the separate feature worktree.

Owner-reported completed action IDs and non-secret results: [owner fills in here]. Do not infer that an action is complete from an earlier report. Verify each safe item independently.

Continue outstanding tasks in the execution ledger. First verify the reported Preview development database association and exact auth callback/configuration without printing secret values. Do not send an email unless a new explicit authorization is included. Use read-only Preview checks before any hosted write. Request fresh explicit authorization for hosted content/media/staff changes, migrations, real emails, production operations, DNS, or other out-of-scope actions.

Current source fix: inactive inquiry controls now disable until the service and approved privacy notice are ready. Its regression suite passed 20/20; lint, TypeScript, production build, npm audit (0 vulnerabilities), and diff check passed after the fix. Local production-mode smoke checks verified representative route responses and one-minute stale-while-revalidate behavior; they did not verify hosted mutation invalidation or runtime database isolation.

Required remaining work includes: review the current main/Sprint3 Preview deployments and protection; authenticated staff access and role gates when owner session is available; public route/navigation/theme/responsive and browser console/network checks; safe runtime database association; mutation-based cache tests only after separate authorization; formal axe/Lighthouse, keyboard, contrast, and screen-reader audit; official content and privacy decisions; complete/maintain docs/OWNER-ACTIONS-ON-RETURN.md and docs/sprint-3-execution-ledger.md; run final regression after source edits; review the full diff for secrets/test data; commit and push only codex/sprint-3-ceo-review; create/update one draft PR targeting main; never merge it.

Standing restrictions: no production Supabase access or writes, no push to release/production, no Production deployment/promotion, no DNS changes, no hosted environment/auth settings without approval, no hosted migrations, no real inquiry emails, no member-system access or modification, no paid service purchases, no branch/tag deletion or force-push, no fabricated feedback or policy, and no secret disclosure.

Update the ledger with evidence and commits as work progresses. Finish all independent work and prepare a verified final handoff. Do not claim all Sprint 3 acceptance complete until the actual CEO review and management approvals occur.
```
