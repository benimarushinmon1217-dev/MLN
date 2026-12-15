# MLN MISSION ACCEPTANCE CRITERIA

Every engineering mission under `MAIN COMMAND CENTER`, `AEGIS`, `SENTINEL`, or `POLARIS` must satisfy all applicable criteria below before closure:

1. **Scope & Boundary Compliance:** Zero unauthorized external deploys, DNS changes, remote pushes, or edits to protected owner files (`PROTECTED_BASELINE.json` `0` SHA-256 mismatches).
2. **Non-Weakened Regression Verification:** All existing suites (`lint`, `typecheck`, `npm test` with `ATLAS_TEST_FFMPEG`, `build:preview`, `inspect:export -- --preview`, `verify:http`, `verify:hero-video`, `verify:browser`, `verify:studio-browser`, `verify:release -- --preview`) run after final edits and pass with zero skipped assertions.
3. **Clean-Checkout Reproducibility:** Changes committed to an isolated review branch build and pass cleanly without relying on uncommitted owner files or `.atlas/` operator state.
4. **Security & Supply-Chain Hygiene:** `npm audit --omit=dev` and `npm ls --depth=0` checked; zero hardcoded secrets or leaked workstation paths in logs/API responses.
5. **Traceability & Continuity:** Mission report written under `docs/mission-<id>-report.md`, `.atlas/mission-<id>/` continuity artifacts persisted, and Command Center registers (`RISK_REGISTER.md`, `ENGINEERING_STATUS.md`, `MISSION_REGISTRY.md`) updated.
