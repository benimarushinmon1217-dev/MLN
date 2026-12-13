# MLN Content Studio operator guide

## Start on an authorized workstation

Install Git and Node.js 24. From the MLN checkout, run the following commands.

```powershell
npm ci
npm run studio:setup
npm run studio
```

On Windows, double-click `Launch Content Studio.cmd` after setup. The launcher opens a one-use link on `127.0.0.1`. Close the terminal to end the session. Open a new launch session if the browser loses its cookie. Studio uses `.atlas` in the checkout by default. To keep state on a separate encrypted drive or OS user profile, set `MLN_ATLAS_STATE` to an absolute private directory before running setup. Keep the state directory accessible to the authorized OS account only. Never share the one-use link or expose Studio through a network interface or tunnel.

## Edit and preview

Choose a collection or section. Select a record, duplicate it, or start a new draft. Use the optional fields to add specifications, variants, galleries, related records, descriptions, review dates, homepage selections, and search metadata. The record ID stays stable and the URL slug can change only after link review. A higher sort order appears later in the list. For bulletins, choose Markdown to use the supported headings, paragraphs, lists, emphasis and links. Review generated copy and media with the content owner.

Duplicating a record copies its existing metadata as a starting point. Before previewing a duplicate, give it a unique slug, short description and SEO title/description, and remove specifications or relationships that do not apply. The validator intentionally rejects duplicate routes and metadata rather than silently rewriting the source record.

Drafts autosave to the workstation. The **Publication choice** sets which changes will enter a review. Choose **Ready to publish** after editing. An edit to a ready record returns it to a draft until selected again. An archived or withdrawn record is excluded from the candidate only after the operator approves the release. The Command Center lists references to content and media, and the schema blocks broken relationships. In **Website preview**, build the draft or approved view and choose a public route and viewport size. The private preview uses the actual showroom templates and carries a no-index directive.

Use the media library to inspect references and copy a media path into the editor. Replacement creates a new immutable asset. Update the relevant records to use the new path and inspect the change in preview. Downloads need a resource record before inclusion in the public build. [Media and collateral guide](MEDIA.md)

## Synchronize drafts

Set up a separate bare Git repository on an owner-controlled local or mounted private location. The private Git path must remain separate from both the public repository and the deployment target. Open **Synchronization**, check both revisions, and enter the shared transfer passphrase. Git receives an authenticated encrypted capsule containing the draft and the referenced private uploads eligible for transfer. Keep the passphrase in an approved password manager. Concurrent edits stop synchronization until the operator reconciles both copies. Each workstation can keep editing locally during a remote outage. [Backup and recovery guide](RECOVERY.md)

## Review and approve a release

1. Confirm the intended content and media, preview the changes, and mark the selected records ready.
2. In **Configuration**, select the approved local Git base. It must contain the reviewed Atlas templates and approved content file. Start from a committed source revision so unrelated workspace edits cannot enter the release.
3. Use the **Publishing center** to prepare the candidate with the exact owner-approved HTTPS `.com` origin saved in **Configuration**. A placeholder or local preview origin cannot produce an indexable release. Read the exact content diff, changed media paths, recorded check results, and export digest. If a slug changes, verify inbound links and deliberately acknowledge the URL change. Automated acceptance tests use a unique fixture origin only in a disposable Studio profile; never reuse it for a company release.
4. Enter the confirmation displayed by Studio to record the isolated candidate as a recoverable local Git revision. This updates the local Studio base. The primary checkout remains available for unrelated development.
5. Use a disposable bare Git target in **Local simulation** to exercise the Git stage. For an owner-authorized Cloudflare Pages Git integration, set `deploymentMode` to `git` in the private workstation configuration outside the browser. Confirm the approved HTTPS `.com` origin, intended production branch, HTTPS GitHub origin, and deployment authorization. Use **Deploy approved revision** to send the exact ready commit. A deployment uses normal fast-forward Git acceptance. Turn off unwanted Cloudflare preview builds under Branch Control. [Cloudflare Pages branch controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
6. Supply a scoped Cloudflare Pages read token through `ATLAS_CF_READ_TOKEN` and set the account and project IDs to check deployment status. Studio matches the commit and branch before checking the live routes. Status is recorded separately for the local Git approval, remote Git acceptance, provider build, and verified live response. [Cloudflare deployment status API](https://developers.cloudflare.com/api/pages/deployments/methods/list/)

To restore previous approved content, open its completed release and select **Prepare previous content**. Review it as a new revision; the Git history and media remain recoverable. If a local preparation fails, use the Command Center result and prepare again after correcting it. If approval was interrupted, use the same approval control and code. It checks the exact tree and parent before resuming.

## Scheduling and maintenance

Schedule a specific approved revision with the workstation’s displayed time zone. Review the UTC time and destination. Studio runs a due schedule while open. On an approved Windows workstation, IT can run `npm run studio:schedule` through Task Scheduler from the correct repository and state directory, using the authorized OS account. The runner will skip execution whenever another Studio process owns state. It only processes recorded due schedules and supports retries through Git revision detection. A powered-off workstation cannot run jobs. No remote workflow is enabled by this project.

Run available checks in **Command center**. Use **Marketing** for approved-source collateral, QR codes and campaign URLs. Use **Reports** to download maintenance, management, and coding-agent handovers. The optional Analytics and Search Console links open owner-configured dashboards. Keep credentials in the operating environment or approved credential storage. Do not save passwords in documentation, Git, browser bookmarks, or alongside archives.
