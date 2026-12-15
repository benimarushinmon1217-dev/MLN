# SENTINEL ACCEPTANCE CRITERIA (MISSIONS 018–020)

**Status:** **SATISFIED (Campaign Closed at Mission `020`)**

1. **SATISFIED (`018–020`):** All `FM-01`–`FM-05` failure modes exercised via deterministic automated crash/corruption/degraded-host drills (`tests/atlas-sentinel-resilience.test.mjs`, `tests/atlas-sentinel-recovery.test.mjs`, `tests/atlas-sentinel-degraded-host.test.mjs`).
2. **SATISFIED (`019`):** Full clean-workstation restore drill from encrypted `.atlas` backup verified with byte-exact SHA-256 parity and clean Ed25519 key-exclusion/rotation handling (`tests/atlas-sentinel-recovery.test.mjs`).
3. **SATISFIED (`018–020`):** Zero silent data loss, zero dangling stale locks, and fail-closed behavior confirmed on corrupt state files (`studio/core.mjs`, `studio/production-bridge.mjs`, `studio/attestation.mjs`, `studio/workstation.mjs`).
4. **SATISFIED (`018–020`):** All Release Gate 1 checks (`lint`, `typecheck`, `npm test`, `verify:release -- --preview`, `verify:browser`, `verify:studio-browser`, `npm audit --omit=dev`) and `32/32` `PROTECTED_BASELINE.json` invariants preserved.
