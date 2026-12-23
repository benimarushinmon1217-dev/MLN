# 02 — Studio to Cloudflare staging publishing

Status — Local simulation passed. Live publishing remains disabled.

## Existing workflow

- Studio projects only records marked Ready (or explicitly withdrawn) onto the approved base. Private drafts remain in the private state directory. Preparation checks the committed base digest, builds an isolated checkout, verifies the export, and records the exact staged tree.
- Approval rechecks the tree and export before creating a local approval commit. Deployment is a separate action. The Git path pushes the exact approved commit by fast-forward to the configured branch. Git acceptance, provider build and live route verification are separate states.
- A previous release is restored by preparing its preceding content as a new reviewed commit. This preserves history and can fast-forward the deployment branch. The Pages Direct Upload adapter does not support in-place CLI rollback and live execution remains blocked by holding mode.

## Staging configuration and limits

A read-only lookup of the MLN Cloudflare project confirmed `mln-staging.pages.dev`, production branch `main`, no Git source reported, and recent successful `ad_hoc` deployments. The latest was preview `bf0a791d-1669-4573-8a1b-f9417ce16014`, while the canonical production-environment deployment was `85f9efb6-43dd-41e0-a9aa-73ad5ef59135`. Cloudflare's production environment here denotes the staging project's canonical deployment.

- Current Studio defaults are `deploymentMode=disabled`, `releaseRef=HEAD`, `productionBranch=main`, and a placeholder site origin. No settings were changed.
- For the local simulation, use `deploymentMode=simulated`, a separate disposable bare Git repository as `simulationRemote`, and the intended branch as `productionBranch`. The test uses the staging URL as its origin with mocked provider and live checks.
- The existing Git deployment path would require a Git-connected Pages project, an approved credential-free HTTPS GitHub origin, matching committed release base and branch, and explicit authorization. It also requires an approved HTTPS .com origin for the release build. The current staging pages.dev origin does not satisfy that release-build check. No working live Git configuration for this project was established.
- The Direct Upload adapter can validate a candidate and construct a Pages upload command in a mock, but Studio's publishing workflow does not invoke it for live deployment. Live upload and remote verification remain blocked. A staging-specific approved build and upload/status integration would need separate review before use.
- The current status helper queries production deployments and matches the exact commit and branch. It cannot verify the observed preview through that path. A separately authorized Pages read token would be required for live status. Never place tokens in source or exports.

## Evidence

- `node --test tests/atlas-cloudflare-pages.test.mjs tests/atlas-production-bridge.test.mjs` — 20 passed, 0 skipped. Pages execution was mocked, including holding-mode rejection, candidate checks and error handling.
- `node --test tests/atlas-staging-publishing.test.mjs` — 2 passed, 0 skipped. A disposable bare repository accepted the exact reviewed revision, repeated safely, retained its head after a mocked provider failure, and accepted a new restoration commit by fast-forward. Private draft projection and mismatched-base rejection also passed.
- No uploads, GitHub pushes, Cloudflare configuration changes or hosted route checks were performed. The restoration test exercises Git mechanics with synthetic reviewed records; it does not build or publish a real release.

Next — Review the staging integration gap before any authorized hosted work. Continue local content and recovery failure tests independently.
