# 03 — Content Studio failure and recovery verification

Status — Local failure scenarios passed after fixes. Hosted publication remains untouched.

## Evidence

- Disposable candidate fixtures covered corrupt JSON and unsafe manifest entries, missing and modified assets, restricted export paths, and an interrupted build callback. The prior candidate and ledger remained valid after failed generation.
- A disposable Git review rejected a changed staged content tree without approving it. Private draft projection and mismatched base rejection also passed.
- Existing AEGIS tests covered signature tampering, replay, stale candidates, traversal and Windows junction containment. Existing media tests rejected invalid signatures, MIME mismatches, unsafe names and invalid PDF content.
- Simulated deployment failures and rollback failures preserved the last valid target. Tests covered history eviction and restoration of an older revision.
- Focused AEGIS, media, bridge and publishing tests — 14 passed, 0 skipped. The initial restricted run could not create junctions or run Git's shell; the credential-free rerun passed.
- Affected Studio, bridge, readiness and publishing tests — 22 passed, 0 skipped. Local Studio browser verification passed 21 scenarios and 11 accessibility scans with 0 violations, overflow or errors. ESLint passed for changed files.

## Fixes

- Candidate manifest reads now use the existing directory and file containment checks. Cleanup accepts only candidate IDs matching the actual directory, preventing a corrupt manifest from selecting an outside path.
- Malformed manifests return a controlled conflict. Manifest file entries are checked for unsafe paths, invalid sizes and hashes, and duplicates.
- Failed rollback reports failure. The most recent successful deployment or restoration is retained across failed attempts and selected for default recovery. Candidate cleanup protects that reference.

## Limits

The interrupted build was a controlled exception after writing a partial export. A hard process kill or power-loss drill was not repeated. The existing SENTINEL recovery evidence remains applicable. No live deployment, hosted verification or production credential was used.

Next — Continue the owner workflow usability review using the isolated development branch.
