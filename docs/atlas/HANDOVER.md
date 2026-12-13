# Project Atlas closure handover

Updated: 2026-12-13 (Asia/Manila)

## Current state

- Checkout: `D:\Ramoel\PORTFOLIO\MLN`, branch `codex/mln-premium-cinematic`.
- Starting revision: `041077a2e092e12cb0be9f7df5f0e65d658ba7aa`.
- Local commits include `b04d746 fix(atlas): serialize Studio job status storage`, `2838655 fix(foundation): match preview export inspection scope`, and Atlas closure commit `2090504af4efea91d3c4f12ac70497f8313c2a81`.
- Final preview release checks passed: 53 tests, zero skips; static export inspection; direct HTTP; public, operator, and cross-project browser checks; publication simulation; and clean-room recovery. Read `IMPLEMENTATION_REPORT.md` for exact metrics and evidence locations.
- The shared worktree contains ongoing APEX, Foundation, and SILVA changes. Their source files were preserved and left outside the Atlas-owned commit. Check `git status --short` before editing or staging anything further.
- Public MLN is a static export. Studio is a separate authenticated loopback app. Public export does not depend on Studio, a database, or the private member system.

## External-action boundaries

Do not push, merge, deploy, change DNS, publish official content, activate paid resources, rotate credentials, upload externally, or modify the member system without explicit owner authorization. No production HTTPS `.com` origin is configured. The fixture origin, local bare remotes, mocked provider responses, browser traces, and Lighthouse compression proxy are test instruments, not live approvals or service evidence.

Keep drafts, uploaded source media, private state, archives, and diagnostic logs outside public source/export directories. Do not reveal `.env.local` values or copy them into checkpoints. Keep the recovery passphrase separate from encrypted archives.

## Final verification and evidence

The complete acceptance matrix is `ACCEPTANCE_MATRIX.md`. The measured final local checks and their limits are in `EXECUTION_STATE.md`; operator setup and use are in `README.md`; recovery commands and retained clean-room evidence are in `RECOVERY.md`.

Evidence root: `C:\Users\Ramoel\.codex\visualizations\2026\12\12\01a268cb-05ee-7cc1-9f69-2a29a3438562`. It contains `atlas-operator-final-20261213-r8`, `atlas-browser-final-current-20261213-r2`, `foundation-apex-silva-browser-final-closure-20261213-r2`, both Lighthouse runs, the passing publication drill JSON, and the recovery workspace.

The verified source-only handover is `atlas-source-checkpoint-20261213\atlas-handover-20261213T123701959Z-af46117d.tar.gz`, 105,536,138 bytes, SHA-256 `A7D131AAFCEF67C34641BF44C69FB89FF0D4406E399AAAE45D4D0537D65AB704`. It records 290 workspace files at the Atlas closure revision. It is a snapshot of the shared worktree and includes concurrent uncommitted site edits; it excludes Git metadata, `.atlas`, `.env.local`, dependencies, and generated output. See `EXECUTION_STATE.md` for its full path and verification result.

## Useful commands

```powershell
npm ci
npm run studio:setup
npm run studio
npm run verify:release -- --preview
npm run inspect:export
```

For a release only after separate owner authorization, set `NEXT_PUBLIC_SITE_URL` to the exact approved HTTPS `.com` origin, then run `npm run verify:release` and `npm run inspect:export -- --release`. Review the content, generated export, and provider status as separate gates.

To verify and restore a recovery copy, use `node studio/recovery.mjs verify <archive>` and `node studio/recovery.mjs restore <archive> <new-absolute-workspace>`. Restore only into a new empty directory. Follow `RECOVERY.md`; never place the passphrase alongside the encrypted archive.

## Recovery result

The verified drill recovered 290 source files, six private entries, and one Git repository; restored and edited a draft; validated media; served the no-index private preview; installed dependencies from the local cache with networking disabled; and built a credential-free static export. The encrypted archive and separate handover were hash-verified. Exact paths, SHA-256 values, and elapsed times are in `EXECUTION_STATE.md`.
