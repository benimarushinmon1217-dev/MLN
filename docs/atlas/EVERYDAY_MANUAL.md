# MLN Content Studio: everyday manual

Use this guide when you need to change the public showroom's content. Studio runs only on this workstation. Your edits are private until a reviewed website update is approved and deployed.

## Open Studio

1. Double-click **Launch Content Studio.cmd** inside your MLN installation folder, or open PowerShell in that folder and run `npm run studio`.
2. Keep that terminal open while working. Studio opens a local `127.0.0.1` address. The port can change each time.
3. On another day, launch Studio again. `npm ci` and `npm run studio:setup` are setup steps, not daily steps.
4. Before closing the terminal, wait for **Saved locally** below the editor. **Save draft** gives you an explicit save when you want one.

`npm run dev` opens the public website code at `localhost:3000`. It does not show private Studio drafts. Use **Preview website → Preview my changes** to see draft content in the actual website layout.

## The routine for any content change

1. Choose **Content** (Products, Services, News, or Downloads) or **Website** (Company details, Homepage, or Site settings).
2. Select an existing record or choose **New record**. Enter the content, then wait for **Saved locally**. Editing a published item changes its Studio status to **Private draft**.
3. Open **Preview website** and click **Preview my changes**. Studio builds the website from the current MLN files on this computer plus your saved draft, then serves it privately on `127.0.0.1`. When it appears, choose a page under **Page to view**, switch **Screen size** between Desktop and Mobile, or choose **Open local preview in a new tab**. Fix any content, image, link, or layout problem in the editor; click **Preview my changes** again after further edits to refresh the snapshot. **Preview local approved content** uses this computer's approved content file. Neither preview connects to Vercel.
4. Return to the record and change **Status** to **Ready for review**. Do this for every item you want to include. A private draft is omitted.
5. To update only this computer's website at `localhost:3000`, open **Review changes → Apply ready changes to localhost:3000**. Confirm **APPLY LOCAL WEBSITE**. Studio saves a backup in `.atlas/local-source-backups`, updates `src/content/approved.json`, refreshes its draft base, and copies any referenced private media into `public/media`. Next.js should refresh the local page automatically. This does not publish to the Internet.
6. For the existing MLN staging site, no domain purchase or paid service is needed. **Review & publish → Prepare a release snapshot** validates and builds the approved changes for https://mln-staging.pages.dev/.
7. Read the release files, content differences, media paths, and check results. If a page address changed, check its old links and confirm the link review box only after doing so.
8. Choose **Approve release** and enter the exact confirmation Studio asks for. Approval records the release but does not publish it.
9. Choose **Deploy approved release** and enter DEPLOY plus the release ID shown by Studio. This sends that exact approved Git revision to the staging project's main branch. Cloudflare Pages builds the connected staging project.
10. Choose **Check status**. Without a Cloudflare read-only connection, Studio checks the expected public page content and canonical links; this confirms the website content but does not report Cloudflare's internal build ID. If Cloudflare Access prevents Studio's check, use the staging link in a browser where you are already signed in and treat the status as **NOT VERIFIED** until the expected content appears.

**Current staging connection:** Cloudflare Pages project **mln-staging** is connected to the MLN GitHub repository with **main** as its primary branch. In this project, “production” is Cloudflare's name for the staging project's primary branch; it is not the official MLN production website. The separate **Cloudflare API publisher** panel is not used for this Git workflow. A company domain, DNS changes, production setup, or paid service are not required to update the current staging link. Keep those as separate future owner decisions.

### What the status choices mean

| Choice | Effect |
| --- | --- |
| **Keep current website version** | Leaves the current public version in place for the next update. |
| **Keep as private draft** | Saves your edit on this workstation; it is excluded from the next proposed update. |
| **Ready for review** | Includes that edit when you prepare a website update. |
| **Remove from website after approval** | Proposes withdrawing an existing public record. It stays public until a reviewed update is deployed. |
| **Archive after approval** | Proposes archiving an existing public record through the same review process. |

## Situation: post a bulletin update

1. Open **Content → News** and choose **New record**. To edit an existing announcement, select it from **Records**.
2. Fill in **Title**, **Short description**, **Category**, **Publication date**, and **Page address**. The page address is the last part of a URL such as `/bulletin/new-company-update/`; use lowercase letters, numbers, and hyphens, and keep it unique.
3. Add the full article in **Add more details (optional) → Body**. If you use Markdown, select the supported body format. Review headings, lists, emphasis, and links in the preview.
4. If there is an image, upload it under **Content → Images & files**, copy its media path, then attach it to the News record. Add useful alternative text. Mark an example or unconfirmed announcement as a **Sample announcement**.
5. Preview the new article page and the News listing. Check the date, facts, names, links, image, and mobile layout. Get content owner approval for company announcements.
6. Mark the record **Ready for review**, then follow **The routine for any content change** above.

## Situation: release a new product

1. Open **Content → Products** and choose **New record**. Use **Duplicate record** only when the new product genuinely shares the old product's structure.
2. Enter the **Name**, **Short description**, **Category**, **Product type**, and a unique **Page address**. The record ID is generated and stays under **Record identifiers (advanced)**. Add a category ID there only when the site's content structure requires it.
3. Upload approved product images in **Images & files**, then attach the correct media path and alternative text. Add specifications, variants, gallery images, related downloads, and search details under **Add more details (optional)** where they apply.
4. If the item is only a concept or has unconfirmed specifications, mark **Concept or placeholder** and keep it private until the product owner confirms its claims, pricing, and imagery. Check any copied fields if you duplicated a record.
5. Preview the product listing and its detail page, including mobile. Check facts, image crop, links, and the page address. Mark **Ready for review** when the complete product is approved for the proposed update.
6. Prepare, review, approve, and, once authorized deployment is configured, publish the update.

## Situation: add or change a service

1. Open **Content → Services** and choose **New record**, or select an existing service.
2. Enter its **Name**, **Short description**, and relevant category or process details. Add an approved image through **Images & files** if needed. Mark examples as **Sample service**.
3. Preview the Services page on desktop and mobile. Check the wording, image, links, and any claimed capability with the service owner.
4. Mark **Ready for review**, then prepare and review the update. Deployment follows the separate approval step.

## Situation: add a downloadable file

1. Upload an approved PDF or other accepted file through **Content → Images & files**. Studio accepts JPEG, PNG, WebP, MP4, and PDF files under 25 MiB.
2. Copy its media path. Open **Content → Downloads**, create a resource record, and enter its title, description, unique page address, and file path. Link it to related products if appropriate.
3. Preview the Downloads page and open the file. Confirm that the version, company claims, and document itself are approved. Mark the resource **Ready for review**.

An uploaded file does not appear on the public site by itself. A ready resource or another ready record must reference it in an approved update.

## Situation: save progress, make a backup, or resume later

- **Save progress:** Studio autosaves changes to this workstation. Check **Saved locally** or use **Save draft**. This is a working copy, not an independent backup.
- **Make a backup:** Open **More tools → Backups**. Choose **Encrypted backup**, enter a passphrase of at least 12 characters, and choose **Create and verify archive**. Wait for the job to finish. Download the new archive from **Available archives** and keep it on an independent, authorized device or drive. Keep the passphrase in the approved password manager or offline recovery material, separate from the archive.
- **Verify a backup:** In **Verify or restore**, choose the archive, enter its passphrase, select **Verify the archive**, and run the operation. Check the result under **More tools → Checks** if the message is unclear.
- **Independent destination:** An authorized operator can set **Independent backup directory** under **More tools → Workstation setup**; then select **Copy to configured backup destination** during backup creation. This workstation does not have that destination set yet.
- **Handover package:** This contains public source and recovery instructions. Use an encrypted backup for private drafts and uploads. Never rely on a handover package alone to recover Studio work.

If **Saved locally** changes to a save error, leave the editor open and retry **Save draft**. Avoid closing the tab until it confirms a save. To restore a previous autosave or a backup, use the recovery tools with an authorized operator; restoration can replace newer draft work.

## Situation: continue on another workstation

Open **More tools → Draft sync** only after an authorized operator configures a separate private Git repository. Enter the draft transfer passphrase and choose **Synchronize draft**. Check the remote changes first when another workstation may have edited the same material. Studio stops on conflicting edits so they can be reconciled.

**Draft sync moves private work between Studio workstations. It does not publish to the website.** This workstation's draft remote is not configured yet.

## Situation: remove something from the website

Open the published product, service, or news record and choose **Delete record**. Type `DELETE` when prompted. Studio marks an existing public record for withdrawal; it remains on the live site until a reviewed update is deployed. A brand-new private record is removed only from the local draft. Check related links and media references before approving the removal. Uploaded media remains in the library.

## If a step looks stuck

| You see | Do this |
| --- | --- |
| Draft changes are missing from `localhost:3000` | Open **Preview website → Preview my changes** in Studio. The public dev server reads approved source. |
| A change is missing from **Review changes** | Return to its record and set **Status → Ready for review**, then prepare again. |
| **Review changes** says the Git release base differs from the draft | Leave the draft and `approved.json` intact. An authorized operator must review the current approved content against the selected committed release base, then record or select a matching base. Restart Studio and check the readiness message again. |
| A new image is not visible | Copy its media path from **Images & files**, attach it to the record, and rebuild the draft preview. |
| **Publish approved update** is unavailable | Ask the authorized operator to confirm the public origin, deployment mode, branch, and hosting connection. Do not substitute a preview address. |
| Backup has no independent copy | Download the archive to an approved separate drive, or have the operator configure **Independent backup directory**. |
| A job fails | Open **More tools → Checks** and read the latest result before retrying. |

For technical publication and recovery procedures, use the [operator guide](README.md), [media guide](MEDIA.md), and [backup and recovery guide](RECOVERY.md).
