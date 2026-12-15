# SENTINEL ACCEPTANCE CRITERIA (MISSIONS 018–020)

1. All `FM-01`–`FM-05` failure modes exercised via deterministic automated crash/corruption drills.
2. Full clean-workstation restore drill from encrypted `.atlas` backup verified with SHA-256 parity.
3. Zero silent data loss, zero dangling stale locks, and fail-closed behavior confirmed on corrupt state files.
4. All Release Gate 1 checks and `PROTECTED_BASELINE.json` invariants preserved.
