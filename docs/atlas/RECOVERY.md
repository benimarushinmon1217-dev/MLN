# Atlas backup and recovery

Content Studio keeps drafts, media originals, checkpoints, and operational state in the private workspace, `.atlas` by default. The public export is served from its own directory. If a workstation fails, the public site continues serving the last deployed export.

## Choose a package

| Package | Scope | Format |
| --- | --- | --- |
| Encrypted backup | Current source checkout, approved assets, private workspace, Git branches and tags, and recoverable private Git revisions | Authenticated AES-256-GCM envelope around a gzip USTAR archive |
| Handover | Current source checkout, approved assets, dependency lockfile, documentation, and recovery reader | Standard gzip USTAR archive with a SHA-256 manifest |

The backup reader uses Node.js 24 and Git. The archive writer derives its encryption key with scrypt and generates a new salt and nonce for every backup. Passphrases are entered locally and should be kept in the company’s authorized password manager or offline recovery material. Store the verified handover alongside an off-site encrypted backup so the reader can be recovered when both the workstation and Git hosting are unavailable. Check any unexpectedly unfamiliar source file before handing a source package to another team.

The Git bundle preserves committed objects and refs. The archive preserves current working-file bytes, including unsynchronized edits captured at backup time. The restored index is regenerated from recorded HEAD. Pending review candidates are recovered with their evidence and require a new export and review. An interrupted publication with an existing Git revision can resume by checking that exact revision. Re-enter service credentials on the replacement workstation using the company’s authorized credential stores. Workstation-specific destinations are cleared, active publication schedules are cancelled with their evidence preserved, and deployment starts disabled after recovery.

## Create and verify

1. Use **Backup and recovery** in Studio or run a console command below. Pause repository edits until the backup completes.
2. Choose an existing company-approved directory for an independent copy. Use a different physical device or an existing authorized off-site share for the third copy.
3. Verify the archive from the independent destination. Compare the revision and file count with the local receipt. Schedule a recovery exercise after major workflow changes and test the most recent backup quarterly.
4. Retain at least one successfully restored backup. Use the confirmed retention action to prune older archives in the local backup directory.

```powershell
node studio/recovery.mjs backup D:\ApprovedBackupFolder
node studio/recovery.mjs handover D:\ApprovedBackupFolder
node studio/recovery.mjs list D:\ApprovedBackupFolder
node studio/recovery.mjs verify D:\ApprovedBackupFolder\atlas-backup-<timestamp>-<id>.atlas
```

Use the private Git repository as a second copy and initialize a separate private draft-sync repository with the release workflow’s dedicated Git configuration. An independent recoverable encrypted archive supplies the third copy. Changes made since the most recent backup or synchronization can be lost if the only remaining device is lost.

All archives are checked after writing. The reader verifies both archive framing and file hashes. An encrypted backup also requires a valid authentication tag. At most 30,000 files and 8 GiB of uncompressed input can be processed per archive. A running backup writes an isolated staging file and creates the timestamped archive only after verification.

## Recover to a new workspace

1. On a replacement workstation install Node.js 24 and Git. Obtain the latest verified encrypted archive and a trusted handover or a clean copy of the corresponding source. An authorized operator can verify the handover’s manifest using the reader or inspect it with the operating system’s tar command.
2. Use `studio/recovery.mjs` from the trusted copy. Pass an absolute path for a new destination. Verify the archive first and then type `RESTORE` when prompted. Recovery verifies the archive and Git history before making the new workspace available. If an archive or restore fails, keep the source media intact and retry with a verified earlier copy in a new directory.
3. Open a terminal in the recovered checkout and install dependencies with the checked-in lockfile. Use your normal company-approved npm cache or registry.
4. Launch Content Studio, open the recovered draft, confirm a referenced media item, save a disposable edit, and exercise private preview. Review recovered release and synchronization state before reconfiguring remote connections. Reconfirm pending publication authorizations with the project owner.
5. Generate and inspect the independent public export using a safe local testing origin. Take a replacement local checkpoint after recovery is verified.

```powershell
node studio/recovery.mjs verify D:\ApprovedBackupFolder\atlas-backup-<timestamp>-<id>.atlas
node studio/recovery.mjs restore D:\ApprovedBackupFolder\atlas-backup-<timestamp>-<id>.atlas D:\RecoveredMLN
Set-Location D:\RecoveredMLN
npm ci
npm run studio
$env:NEXT_PUBLIC_SITE_URL = 'https://example.invalid'
npm run verify:release
```

For theft or loss of company account access, the owner coordinates device revocation, credential replacement, and access restoration through the existing providers. Use the backup to recover the workspace, then work through the publishing review before reconnecting a live destination. If a publication was incorrect, prepare a reviewed content rollback revision and obtain the usual deployment authorization.
