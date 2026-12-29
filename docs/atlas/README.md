# MLN Content Studio operator guide

For everyday tasks and examples, start with the [everyday manual](EVERYDAY_MANUAL.md). It is also available under **More tools → Guides** in Studio. The [staff workflow review](../operations/overnight-readiness/04-owner-workflow.md) includes desktop and mobile examples.

## Start on an authorized workstation

Install Git and Node.js 24. From the MLN checkout, run the following commands.

```powershell
npm ci
npm run studio:setup
npm run studio
```

On Windows, double-click `Launch Content Studio.cmd` after setup. The launcher opens a one-use link on `127.0.0.1`. Close the terminal to end the session. The launcher restores the original working directory when it exits. If setup reports missing Git, ask IT to install Git and make it available on PATH. Open a new launch session if the browser loses its cookie. Studio uses `.atlas` in the checkout by default. To keep state on a separate encrypted drive or OS user profile, set `MLN_ATLAS_STATE` to an absolute private directory before running setup. Use a full path such as D:\MLN-private\Studio on Windows. Relative paths and drive-root-relative paths are rejected. If Studio cannot open the directory, check the path and its permissions before restarting. Keep the state directory accessible to the authorized OS account only. Never share the one-use link or expose Studio through a network interface or tunnel.

## Edit and preview

Choose a collection or section. Select a record, duplicate it, or start a new draft. Use the optional fields to add specifications, variants, galleries, related records, descriptions, review dates, homepage selections, and search metadata. The record ID stays stable and the URL slug can change only after link review. A higher sort order appears later in the list. For bulletins, choose Markdown to use the supported headings, paragraphs, lists, emphasis and links. Review generated copy and media with the content owner.

Duplicating a record copies its existing metadata as a starting point. Before previewing a duplicate, give it a unique slug, short description and SEO title/description, and remove specifications or relationships that do not apply. The validator intentionally rejects duplicate routes and metadata rather than silently rewriting the source record.

Products, Services, and Bulletin records have a **Delete record** action. Studio asks you to type `DELETE`. Removing a private draft deletes it from the local draft. Removing a record in the approved base marks it for withdrawal; the public site changes only after that withdrawal passes a separate release review and is published. This action leaves uploaded files in the Media library, and any references from other records should be reviewed before release.

Drafts autosave to the workstation. Editing any item makes its status **Private draft**. Set **Ready for review** once the edit is complete. Record IDs and category IDs are available under **Record identifiers (advanced)** when needed. A removal or archive affects the public site only after a separate update review and approval. Use **Preview website** to check your draft or the published version. The preview uses the actual showroom templates and carries a no-index directive.

Use the media library to inspect references and copy a media path into the editor. Replacement creates a new immutable asset. Update the relevant records to use the new path and inspect the change in preview. Downloads need a resource record before inclusion in the public build. To audit `public/media/` usage, quarantine confirmed orphans into recoverable `.atlas/trash/` batches, or restore quarantined batches, open **Content -> Media lifecycle** (`#mediaLifecycle`). [Media and collateral guide](MEDIA.md)

## Synchronize drafts

Draft transfer is an optional advanced workflow. Under **More tools → Draft sync**, an authorized operator can synchronize encrypted drafts between workstations using a separate private Git repository. Keep the transfer passphrase in the approved password manager. Concurrent edits stop synchronization until both copies are reconciled. [Backup and recovery guide](RECOVERY.md)

For the local staging rehearsal and separately authorized manual procedure, see [Staging publishing](STAGING_PUBLISHING.md).

## Review and approve a release

0. Open **Review → Release readiness** (`#releaseReadiness`) for a centralized read-only overview of preview vs production readiness across content validation, freshness, missing media, lifecycle blocks, schedules, backups, configuration, and manual owner sign-off.
1. Preview the intended content and media, then mark each completed item **Ready for review**.
2. Under **More tools → Workstation setup**, an authorized operator selects the approved local Git base. It must contain the reviewed templates and approved content, and must start from a committed source revision.
3. Open **Review changes** and choose **Prepare changes for review**. Read the exact content changes, media, checks, and export summary. Confirm any changed public links. A placeholder or preview address cannot produce an indexable release.
4. Enter the confirmation displayed by Studio to record the isolated candidate as a recoverable local Git revision. This updates the local Studio base. The primary checkout remains available for unrelated development.
5. Use a disposable bare Git target in **Local simulation** to exercise the Git stage. The current staging project is already connected to the MLN GitHub repository, uses **main** as its primary branch, and is configured in this workstation for https://mln-staging.pages.dev/. No custom domain, paid service, or direct Cloudflare upload token is needed for this staging Git workflow. Use **Deploy approved release** to send the exact reviewed commit; Studio checks the expected remote base and accepts only a fast-forward. The Pages project then builds its connected branch.
6. **Check status** verifies the recorded public routes and expected page content even without a Cloudflare API token. This does not identify Cloudflare's internal deployment ID or build status, and an Access challenge can prevent the server-side check. A separately configured, scoped **ATLAS_CF_READ_TOKEN** is optional when exact Cloudflare deployment ID and build status are needed. Studio matches the deployment commit and branch before checking live routes. [Cloudflare deployment status API](https://developers.cloudflare.com/api/pages/deployments/methods/list())

To restore previous approved content, open its completed release and select **Prepare previous content**. Review it as a new revision; the Git history and media remain recoverable. If a local preparation fails, use the Command Center result and prepare again after correcting it. If approval was interrupted, use the same approval control and code. It checks the exact tree and parent before resuming.

## Scheduling and maintenance

Schedule a specific approved revision with the workstation’s displayed time zone. Review the UTC time and destination. Studio runs a due schedule while open. On an approved Windows workstation, IT can run `npm run studio:schedule` through Task Scheduler from the correct repository and state directory, using the authorized OS account. The runner will skip execution whenever another Studio process owns state. It only processes recorded due schedules and supports retries through Git revision detection. A powered-off workstation cannot run jobs. No remote workflow is enabled by this project.

Everyday work is on the Dashboard, Content, Website, and Review links. **More tools** contains optional checks, draft transfer, marketing, reports, backups, workstation setup, and guides. Outside Studio, operators can run a read-only dry-run audit anytime with `npm run studio:media-audit` (`--json` for machine-readable output). Keep credentials in the operating environment or approved credential storage. Do not save passwords in documentation, Git, browser bookmarks, or alongside archives.
