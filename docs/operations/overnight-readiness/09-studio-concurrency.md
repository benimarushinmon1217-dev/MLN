# 09 — Studio concurrent editing

Next checkpoint: [10 — Public showroom accessibility](10-showroom-accessibility.md).

## Result

Local verification passed. The isolated sprint branch is `codex/overnight-operational-readiness`, based on checkpoint `fd7db48`. The operator workspace and its pending content were preserved. No push, merge, deployment or Cloudflare change was made.

## Findings and fixes

- A disposable eight-save race reproduced multiple successful writes against revision 0 and a single surviving revision. Draft mutations now run in order and stale saves return a conflict.
- Two tabs can explicitly combine changes to different records. Changes to the same record remain blocked for manual review. The browser offers a private recovery download, retry and confirmed reload. A downloaded draft can be restored with confirmation when its approved base still matches.
- Failed saves retain the open edits and prevent navigation away. A lost response after a successful save can be reconciled. Saved drafts survive a Studio restart.
- Review approval rejects changed drafts and approved files changed outside the selected revision. Interrupted local approval resumes from its checked Git tree and preserves the working draft. Restoring an older approved revision refreshes unchanged records while keeping pending edits.
- The approved source file remained unchanged in the disposable workflow tests. Local approval commits are created only in the temporary Git fixture.

## Verification

- `node --test tests/atlas-concurrency.test.mjs tests/atlas-staging-publishing.test.mjs` — 14 passed, 0 skipped.
- `node scripts/verify-studio-concurrency.mjs` — passed in Chrome with two tabs, same-record conflict, separate-record merge, failed and lost responses, retry, navigation guard, restart and confirmed recovery-file restore.
- `npm run lint` — passed.
- `npm test` — 33 site tests and 106 Atlas tests passed, 0 failed, 0 skipped. FFmpeg was available for the optional test.
- `npm run verify:studio-browser` — 22 scenarios and 11 accessibility scans passed, 0 violations, overflow or errors.

## Boundaries and next action

Recovery downloads contain private content and should be stored securely. Automatic reconciliation requires a retained checkpoint and the same approved base. Conflicting records or changed bases require manual review. Unsaved browser edits cannot be recovered after the tab is closed unless downloaded first. A controlled interruption was tested. Physical power loss was not simulated.

Review the local commit before any integration. Mission 030 approvals and hosted acceptance remain separate and unresolved. PR #53 was untouched.
