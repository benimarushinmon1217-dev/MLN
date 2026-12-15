# SENTINEL ACTIVATION HANDOVER — MISSIONS 018–020

## 1. Handover Metadata
- **From:** AEGIS Cybersecurity Engineering Command Center (Mission `017` Closeout)
- **To:** SENTINEL Resilience & Disaster Recovery Command Center
- **Target Missions:** `018–020` (Provisional)
- **Trigger:** Separate explicit owner authorization (SENTINEL is **STANDBY**, not yet activated)
- **Date:** 2026-12-15

## 2. Executive Summary & Mission Objective
AEGIS (`015–017`) is closed: all `TM-01`–`TM-06` threat surfaces have been audited, Studio loopback auth/CSRF (`timingSafeEqual`, `Sec-Fetch-Site`), Ed25519 offline release-candidate attestation (`SEC-01`), Windows junction/symlink containment, JSON-LD escaping, and static XSS/shell regression guards are verified and merged. SENTINEL (`018–020`) is next in `MASTER_ROADMAP.md` to validate crash/power-loss resilience, lock-contention recovery, encrypted backup restore parity, and degraded-host behavior (`FM-01`–`FM-05`).

## 3. Verified Baseline Entering SENTINEL
- **AEGIS Reports:** `docs/mission-015-report.md`, `docs/mission-016-report.md`, `docs/mission-017-report.md`
- **Active Security Suites:** `tests/atlas-aegis-security.test.mjs`, `tests/atlas-aegis-attestation.test.mjs`, `tests/atlas-aegis-public-surface.test.mjs`
- **Holdings & Controls:** ATLAS Development Freeze Policy (`014-C`), Pre-Launch Holding Mode (`403` live lock), `32/32` protected files untouched in `D:\Ramoel\PORTFOLIO\MLN`.

## 4. Authoritative Scope & Frozen Boundaries
- Respect **ATLAS Development Freeze Policy** (no ATLAS UI redesigns or new Studio tabs; only reliability/resilience fixes and drills).
- Respect **Pre-Launch Holding Mode** (no cloud accounts, domain purchases, or live deployments).

## 5. Protected Files & Operator Data Invariants
Never modify, stage, or commit the `32` protected local files tracked in `.atlas/mission-014c/PROTECTED_BASELINE.json`.

## 6. Relevant Architecture & Code Entry Points
- **Locking & Crash Recovery:** `.atlas/production/operation.lock` (`studio/production-bridge.mjs`), `state.lock` (`studio/core.mjs`), `reconcileInterruptedSimulation()`
- **Atomic Persistence:** `saveJson()` (`studio/core.mjs`), `drafts.mjs`, `schedules.mjs`
- **Backup & Restore:** `studio/backup.mjs`, `studio/recovery-archive.mjs`
- **Media Quarantine Rollback:** `studio/media-lifecycle.mjs`
- **Workstation Health:** `studio/workstation.mjs`, `studio/health.mjs`

## 7. Known Risks & Failure Modes (`FAILURE_MODE_REGISTER.md`)
- `FM-01`: Orphan `operation.lock` / `state.lock` after crashed PID + concurrent request contention
- `FM-02`: Truncated/corrupt `.atlas/*.json` files on abrupt power loss
- `FM-03`: Encrypted `.atlas` backup full round-trip restore onto a clean Windows workstation (including `.atlas/production/` state, minus intentionally excluded `production/keys/`)
- `FM-04`: Interrupted quarantine/restore operations under Windows file locks
- `FM-05`: Graceful degradation when optional external binaries (FFmpeg / ImageMagick) are absent
- Also verify `RSK-05` in `docs/command-center/RISK_REGISTER.md`.

## 8. Security & Integrity Invariants to Preserve
Preserve all AEGIS controls (`safeEqual`, `Sec-Fetch-Site`, Ed25519 attestation, `assertRegularDirectory`, `regularFile`, `serializeJsonLd`, and zero `innerHTML`/`shell: true`).

## 9. Specific Technical Questions for SENTINEL (`018–020`)
1. When `.atlas/production/keys/` is intentionally excluded from encrypted backups (`SEC-01`), verify clean-workstation restore handles pre-existing `attestation.json` transparently (`verifyCandidate()` reports untrusted `keyId` clearly rather than crashing) and freshly generated keys sign new candidates cleanly.
2. Verify `operation.lock` stale-PID cleanup works deterministically under Windows concurrent spawn races.
3. Verify corrupt `draft.json`, `schedules.json`, and `production/state.json` fail closed with actionable operator recovery messages (`release-readiness.mjs` & Studio APIs).

## 10. Non-Goals & Prohibited Operations
- No POLARIS UX changes (`021–023`), no external staging, and no weakened tests.

## 11. Required Verification Gates
All `RELEASE_GATES.md` Gate 1 checks + `docs/command-center/sentinel/ACCEPTANCE_CRITERIA.md`.

## 12. Workstation & Clean-Checkout Environment Notes
Always branch an isolated worktree from latest `origin/main` (`git worktree add ..\MLN-sentinel-018 -b codex/sentinel-018 origin/main`), follow the 12-step GitHub workflow in `AGENTS.md`/`CONTRIBUTING.md`, and configure `ATLAS_TEST_FFMPEG` when running `npm test`.

## 13. Continuity & Reporting Deliverables
Create Mission `018–020` reports (`docs/mission-018-report.md`, etc.) and update `SENTINEL` registers upon owner activation.

## 14. GitHub Traceability & Contribution Metrics
Open a dedicated tracking issue via `.github/ISSUE_TEMPLATE/engineering-mission.yml` (labels `sentinel,governance`) before committing.
