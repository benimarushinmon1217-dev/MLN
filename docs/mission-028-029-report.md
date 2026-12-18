# Missions 028–029 independent assurance

**Verdict — ASSURANCE BLOCKED — RELEASE-BLOCKING DEFECTS REMAIN.** Mission 030 remains on standby. Tracking issue [#48](https://github.com/benimarushinmon1217-dev/MLN/issues/48).

## Scope and revision

The audit began from `5079397961138de1fa0dd7d4086202d6096af711` in an isolated worktree. The operator workspace and owner content were preserved. The engineering fixes require review before integration. [PR #49](https://github.com/benimarushinmon1217-dev/MLN/pull/49) contains the fixes in `c15cb98`, `88c7bf4` and `d088525`.

## Verified locally

- The release verification ran lint, type checking, 116 automated tests with no skips, a static preview export, budgets and HTTP checks.
- Chromium checked 306 layouts and 70 accessibility scans with no reported violations or browser errors. Hero and video checks covered 24 geometries and two motion modes. Studio checks covered 21 scenarios and 11 accessibility scans.
- Candidate verification now requires a valid attestation. Release builds pass the selected build mode to export validation. Mobile product tabs wrap so the active tab stays visible. Default metadata uses the existing title formatter.
- Clean dependency installation and both dependency audits completed. Local adversarial fixtures exercised Studio access controls, integrity checks and recovery behavior.

## Live acceptance

The primary staging hostname was publicly accessible and served three preview-marked sample announcements. Owner review of public access and content is required. Observed video range requests returned full responses for both valid and invalid ranges. Hosting investigation and fresh acceptance are required. The unique deployment hostname required authentication, so authenticated application checks remain blocked.

Sampled live HTML and the search index matched the recorded candidate. This does not establish full artifact provenance. The live browser exercised catalog, search, comparison, shortlist and media interactions. Automated checks do not establish physical-device or human accessibility acceptance.

## Boundaries

No hosted deployment, production change, DNS change or access-policy change was performed. Production publishing remains disabled. Local tests used synthetic mutations and recovery state. A review of company content and hosting is required before release decisions.

The [assurance follow-up](mission-028-029-followup.md) records the sample-free staging export and range acceptance checks. Live acceptance remains blocked.

Follow-up implementation `70b95b95d0d6749ee9b8b9dd2ca89380efb186bd` is tracked in [issue #48](https://github.com/benimarushinmon1217-dev/MLN/issues/48) and [PR #49](https://github.com/benimarushinmon1217-dev/MLN/pull/49). The clean-checkout release and staging builds passed. Hosted acceptance and merge authorization remain outstanding.
