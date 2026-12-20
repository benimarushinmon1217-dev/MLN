# Media and marketing

Upload an asset in Content Studio before adding its reference to a draft. The library stores the source and delivery variants in private Studio storage. Copy the media URL into the appropriate image or resource field. Give each image useful alternative text in its content record. The library's alternative text helps identify an upload and can be reused when assigning the image.

Images accept JPEG, PNG, and WebP up to 12 MiB, 24 megapixels, and 8,000 pixels per side. The library verifies the file signature and decodes the input before creating WebP versions at up to 1,920, 768, and 256 pixels. It keeps the original privately, corrects orientation, and strips descriptive metadata from the delivery versions. Identical source bytes reuse their existing library record. Replacing an upload creates a new reference so existing pages and previously approved revisions can still use the earlier version. Archiving requires confirmation and a reference check. Archived records can be restored.

PDFs accept 1–60 static pages up to 12 MiB. Use a flattened PDF with a classic cross-reference table. The Studio rejects encrypted or interactive documents, annotations, attachments, and compressed object tables. It reconstructs the accepted pages without the source document's catalog or author metadata. Attach an accepted PDF as a resource and review the result in a private preview.

MP4 files accept up to 25 MiB, ten minutes, and 4,096 pixels per side with a 12-megapixel frame ceiling. Install FFmpeg with `libx264` and AAC support. The Studio finds `ffmpeg` on `PATH` or uses the workstation's `ATLAS_FFMPEG` setting. It creates an H.264/AAC MP4 with playback metadata at the start, strips source metadata and chapters, and checks the resulting file size, dimensions, and duration. MP4 upload explains the missing dependency when FFmpeg is unavailable. [FFmpeg downloads](https://ffmpeg.org/download.html)

The approved release copies only the managed files needed by selected content, including responsive image derivatives. Private draft synchronization encrypts the original payload before moving it between workstations and supports 48 MiB of private originals per draft. A receiving workstation revalidates those originals, including FFmpeg processing for MP4. The encrypted recovery archive can carry larger collections. Cloudflare Pages caps each exported file at 25 MiB. [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

Marketing downloads use the approved content snapshot. Product brochures, product specification sheets, and company profiles are available as A4 PDFs or self-contained print-ready HTML. The PDF uses its built-in fonts and writes peso values with the PHP currency code. Document links are clickable, including when a long URL is displayed as “View online.” Product and variant specifications use the same labels and units as the showroom. For content outside those fonts, print the Unicode HTML from your browser. Social and announcement images use a 1,200 × 630 PNG. Only published, current, non-sample announcements can be exported. Graphics that cannot fit approved text are rejected so the text can be reviewed before export. Branded QR codes require an HTTPS destination and preserve the code's quiet zone. Campaign URLs add UTM parameters while retaining existing query parameters and page fragments.

Verify the media and marketing modules with `node --test tests/atlas-media.test.mjs tests/atlas-marketing.test.mjs`. To exercise the optional FFmpeg case, set `ATLAS_TEST_FFMPEG` and `ATLAS_FFMPEG` to the same available encoder before running that command. Compare the generated page visuals in a PDF viewer and try scanning a representative QR before distributing new collateral.

## Media audit, recoverable quarantine, and restoration

The Safe Media Lifecycle workflow (`studio/media-lifecycle.mjs`) lets operators inspect managed files under `public/media/`, quarantine confirmed orphans into local recoverable trash, and restore quarantined batches without risking active content, drafts, or release rollbacks.

### Authoritative inspection & classifications

Audits inspect every eligible regular file under `public/media/` (rejecting symlinks and non-regular paths) across six authoritative local content sources:

1. `src/content/approved.json` (`approved`)
2. Active Studio draft workspace `draft.json` (`content` and `base`)
3. Saved autosave checkpoints (`draft-checkpoints/*.json`)
4. Local backup snapshots (`local-source-backups/*.json`)
5. Isolated release workspaces (`releases/<id>/private.json` and `releases/<id>/review.json`)
6. Pending/active schedules (`schedules.json`)

Every file receives one classification:

- **`referenced`**: Used by `approved` public content. Not eligible for quarantine.
- **`protected`**: Not in `approved`, but used by any draft, checkpoint, local backup, release workspace, or schedule, or sharing a 64-hex `mediaId` sibling derivative with a referenced/protected asset. Not eligible for quarantine.
- **`orphan`**: All required authoritative sources parsed cleanly and hold zero direct or sibling references to the asset. Eligible for explicit quarantine.
- **`unknown`**: Any authoritative source is corrupt, unreadable, missing unexpectedly, or has invalid structure, encrypted/offline recovery archives exist (which cannot be inspected read-only without a passphrase), or the file fails managed path/symlink validation. Fail-closed: never eligible for quarantine while `blockingErrors` are present.

When encrypted recovery archives (`.atlas` / `.tar.gz`) are present under `.atlas/backups/` or a configured `backupDestination`, the audit fails closed (`source: "encrypted-backup"`, `status: "blocked"`) and blocks quarantine because those archives cannot be decrypted during an unauthenticated read-only inspection.

### Dry-run CLI audit

Run the read-only dry-run audit anytime without starting Studio:

```powershell
npm run studio:media-audit
npm run studio:media-audit -- --json
```

The CLI never creates folders, mutates files, or quarantines media. It exits `0` when the audit completes cleanly and exits `2` when `failClosed` blocking conditions are present.

### Studio UI (`#mediaLifecycle`), quarantine, and restoration

Open **Content -> Media lifecycle** (`#mediaLifecycle`) in ATLAS Studio to review total counts and byte totals, filter by classification or filename, select confirmed orphan candidates, and manage quarantine batches:

- **Quarantine (`POST /api/media-lifecycle/quarantine`)**: Requires a current `auditId`, an explicit file list, and the typed confirmation phrase `PRUNE N FILES` (matching the selected count `N`). Inside Studio's in-process mutex and cross-process `.atlas/media-lifecycle.lock` guard (plus `.atlas/state.lock` contention check), the server re-audits, verifies each file's SHA-256 digest matches the audited hash using single-read buffer verification, writes exclusively (`wx`, flushed) into `<state>/trash/<batchId>/` preserving relative paths, persists incremental per-file status (`copied` -> `quarantined`) in `<state>/trash/<batchId>/quarantine-manifest.json` (`schemaVersion: 2`, `permanentlyDeleted: false`), and verifies the copied SHA-256 digest before unlinking the original under `public/media/`. If an unexpected error occurs mid-batch, already-moved files are rolled back or a partial-failure manifest record is retained cleanly without exposing host paths. Stale `auditId` or changed file hashes fail with HTTP `409`.
- **Restoration (`POST /api/media-lifecycle/restore`)**: Requires confirmation phrase `RESTORE <batchId>` and pre-flights every requested file for traversal, symlink guards, quarantine SHA-256 integrity, and destination conflicts. Existing files at the destination are never overwritten: identical-hash files are safely recorded as `identicalSkipped`, while differing files block the restore with HTTP `409`. Both schema v2 manifests and legacy Mission 005 manifests are supported for restoration.

### Operational boundaries & disk-space warning

- **Quarantine is NOT permanent deletion:** Moving files to `.atlas/trash/<batchId>/` removes unused public clutter from `public/media/` and future `out/` exports, **but quarantined files remain on disk and continue consuming physical disk space** (including retry-safe copies kept after restore) until manually removed by an authorized operator.
- **No automatic pruning or permanent deletion:** Neither the CLI nor Studio exposes scheduled pruning or a delete endpoint.
- **Security:** All Studio routes enforce loopback-only binding (`127.0.0.1`), active browser session cookie + `Origin` CSRF validation, strict path containment, sanitized error responses, and serialized mutation locking.
- **Backup coordination:** `.atlas/trash/` is gitignored and excluded from `out/`. Include or exclude `.atlas/trash/` intentionally when creating offline encrypted backups via `studio/recovery.mjs`.

Run `npm run verify:marketing` to generate labeled, disposable local samples and verify the document, graphic and campaign outputs. The samples use a reserved example origin and must not be distributed.
