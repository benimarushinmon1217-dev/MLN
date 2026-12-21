# MLN staging publication

## Scope and destination

The Studio staging rehearsal prepares a signed Pages candidate with a restricted Range worker for `mln-staging` at `https://mln-staging.pages.dev`. Its proposed Pages branch is `main`. This is the production environment *of the staging project*, which updates the staging alias. It is separate from the corporate production website and from Studio's existing Git publication mode.

The last owner-provided dashboard evidence showed an ad hoc deployment and a Git repository Connect control. Direct Upload supports a prebuilt folder through Wrangler or dashboard upload. A Git push alone does not publish a Direct Upload project. Git integration can also use Wrangler manual uploads, but its automatic build settings must be checked separately. The current account, branch, domains and deployment type have not been checked live in this mission.

The rehearsal never uploads, pushes, changes settings or enables publishing. Its mock status is not evidence of a hosted deployment. Production holding mode and PR #53 remain unchanged.

## Prepare and rehearse locally

1. Use an authorized, clean, committed checkout with the reviewed approved content and tracked public assets. Reconcile and commit approved source changes through the existing review workflow first. Keep private drafts and Studio state outside the public source tree. Do not discard unrelated edits to obtain a clean checkout.
2. Start Content Studio and open **Review & publish**, then **MLN staging rehearsal**. Choose **Prepare staging candidate**. Studio builds from tracked source and checks committed approved inputs. It excludes review samples and private paths, checks noindex headers and page metadata, and requires an empty sitemap. The candidate is signed with the workstation key.
3. Check the candidate ID, artifact digest and destination. Select a scenario and choose **Simulate staging deployment**. Type `SIMULATE DEPLOY`. The mock response must match the project, deployment ID, branch and source revision. The staging history remains separate from production and the ordinary simulation.
4. For an interrupted result, inspect the simulated outcome and use the matching reconciliation action. Type `RECONCILE STAGING`. The outcome buttons only simulate provider status. No live state is inferred.
5. Choose a retained successful staging deployment and select **Simulate staging rollback**. Type `SIMULATE ROLLBACK`. Studio rechecks the retained candidate. A failed rollback leaves the last known simulated deployment recorded.

The candidate includes the generated _worker.js and _routes.json. Their hashes are covered by the candidate signature. The video manifest and worker source must match committed inputs. The candidate artifact is at `<Studio state>/production/candidates/<candidate-id>/artifact`. The adjacent manifest and attestation are private records and must never be uploaded. The default Studio state is `.atlas` in the checkout, or the absolute directory configured in `MLN_ATLAS_STATE`. The candidate source revision and digest are signed for staging. A changed checkout or approved content requires a fresh candidate.

## Separately authorized staging publication

These steps describe a future manual operation. Studio does not perform a live upload. Obtain explicit owner authorization before any upload or rollback.

1. In Cloudflare **Workers & Pages → mln-staging**, confirm the account, project type, current deployment, production branch `main`, and all attached domains. Confirm this project serves only the intended staging environment. If any value differs, stop and reconcile the destination. Record the current successful production deployment ID and URL for rollback. Check Access and Free-plan limits without changing them.
2. Confirm the project can serve Pages advanced mode with its default ASSETS binding. The package includes _worker.js and _routes.json for the three reviewed video paths. Verify the local package and confirm the required rollback deployment remains available before any alias change.
3. Prepare the candidate in Studio from the clean reviewed checkout. Run the successful staging simulation to recheck integrity and source freshness. Record the candidate ID, artifact digest, source Git SHA and exact artifact directory. Check the candidate again immediately before an authorized upload. Never upload the parent candidate directory, private state, source checkout or a general-purpose `out` folder.
4. In an empty working directory with no Wrangler configuration or `functions` folder, use the approved installed Wrangler and the authorized Cloudflare account. Substitute the verified absolute artifact path and signed source SHA in the command below. The `main` branch updates the staging project's primary alias. Obtain explicit authorization for that effect before running it.

```powershell
wrangler pages deploy "<verified-artifact-directory>" --project-name mln-staging --branch main --commit-hash <signed-source-sha>
```

5. In **Deployments**, match the exact project, production environment, branch, source SHA and new deployment ID. Wait for a successful deploy stage. Record the deployment URL and compare live routes, security headers, noindex, sample exclusion, video Range and playback against the approved candidate. A successful upload alone does not establish acceptance. If status is uncertain, inspect the deployment list before retrying.
6. If acceptance fails, stop and obtain rollback authorization. In **Deployments**, locate the recorded previous successful *production deployment of mln-staging*, use its actions menu **Rollback to this deployment**, and verify the staging alias and routes. Preview deployments cannot be rollback targets. Retain the prior candidate and deployment references. Cloudflare retention can remove old deployments.

Cloudflare references [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/), [Pages commands](https://developers.cloudflare.com/workers/wrangler/commands/pages/), and [Rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/).
