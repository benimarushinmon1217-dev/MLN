# SENTINEL FAILURE MODE REGISTER

| ID | Subsystem | Failure Mode | Current Mitigation | Planned Drill (`018–020`) |
| --- | --- | --- | --- | --- |
| **FM-01** | `.atlas/production/operation.lock` & `state.lock` | Process killed mid-operation leaving orphan or truncated lock | Dead-PID `ESRCH` + token check; `.catch(() => null)` fails closed (`409`) on truncated locks | **VERIFIED (Mission `018`)** — `tests/atlas-sentinel-resilience.test.mjs` |
| **FM-02** | `.atlas/*.json` & `production/state.json` | Power loss during JSON persistence | Atomic `.tmp` write/rename; `readLedger()` & `releaseReadiness` fail closed (`block`/`409`) without crashing | **VERIFIED (Mission `018`)** — `tests/atlas-sentinel-resilience.test.mjs` |
| **FM-03** | Encrypted Workstation Backup | Corrupt archive, wrong passphrase, or clean restore key loss (`SEC-01` key exclusion) | `scrypt` + `aes-256-gcm`; clean restore parity; `key_missing` & `key_mismatch` fail-closed status + `rotateWorkstationKey()` | **VERIFIED (Mission `019`)** — `tests/atlas-sentinel-recovery.test.mjs` |
| **FM-04** | Media Lifecycle Quarantine | Crash or tamper between quarantine and restore | SHA-256 verification before restore + fail-closed rollback on corrupt batch | **VERIFIED (Mission `018`)** — `tests/atlas-sentinel-resilience.test.mjs` |
| **FM-05** | Missing External Binaries & Degraded Host | FFmpeg absent, Studio lock held, corrupt ledger, non-Git checkout, interrupted simulation | `workstation.mjs doctor` degraded diagnostics + non-Git candidate build + simulation reconciliation | **VERIFIED (Mission `020`)** — `tests/atlas-sentinel-degraded-host.test.mjs` |
