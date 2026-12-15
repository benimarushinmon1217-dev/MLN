# MLN MISSION 016 — AEGIS OFFLINE ATTESTATION (`SEC-01`) & FILESYSTEM HARDENING

**Date:** December 15, 2026
**Command Center:** `AEGIS` (`015–017`)
**Tracking Issue:** `#14` (`https://github.com/benimarushinmon1217-dev/MLN/issues/14`)
**Worktree / Branch:** `D:\Ramoel\PORTFOLIO\MLN-aegis-016` (`codex/aegis-016`, branched from `origin/main` `1b7b2fb6f76cfd17d2df7a2e78cd461c0f79f269`)

---

## 1. Mission Objectives
- Resolve `SEC-01` with standard, offline-capable cryptographic attestation for immutable `.atlas/production/candidates/<id>/` manifests without external services, paid KMS, or exposing private keys.
- Harden symlink, Windows NTFS directory junction, and containment checks across `studio/core.mjs`, `studio/backup.mjs`, and `studio/production-bridge.mjs`.

## 2. Architecture & Security Decisions
- **Ed25519 Workstation-Local Attestation (`studio/attestation.mjs`):**
  - Uses standard Node.js `node:crypto` Ed25519 (`PKCS8` private key `0600` in `.atlas/production/keys/workstation-ed25519.key.pem`, `SPKI` public key in `workstation-ed25519.pub.pem`).
  - Serializes `canonicalManifestPayload(manifest)` with deterministic key sorting (`canonicalJson`), binds `candidateId`, `approvedContentDigest`, `artifactDigest`, sorted `files[]`, and `keyId` (`sha256(spkiDer).slice(0, 16)`), and writes detached `attestation.json`.
  - **Fail-Closed Verification:** `verifyCandidate()` fails closed (`tampered: true`, `attestationFailed: true`, HTTP `409` on simulation) if `manifest.json` or `attestation.json` is tampered, replayed across candidates, signed by an untrusted key, or symlinked; unsigned legacy manifests remain `verified: false, status: "unsigned"` (never treated as authenticated).
  - **Key Isolation & Redaction:** `studio/backup.mjs` excludes `.atlas/production/keys/**` from encrypted `.atlas` backup archives; `studio/core.mjs` `cleanLog()` redacts PEM private key blocks.
- **Residual Risk & Trust Boundary:** Workstation-local keys authenticate builds produced on the local workstation (`scope: "workstation-local"`). Compromise of the workstation host OS/user account or external third-party CA trust remains out of pre-launch scope.
- **Filesystem Containment (`TM-02`):** Normalized Windows case-insensitive `within()` and `regularFile()` (`lstat` + `realpath`) checks in `studio/core.mjs`; `assertRegularDirectory()` + explicit non-swallowed junction/symlink errors in `studio/production-bridge.mjs`.

## 3. Files Modified / Added
- `studio/attestation.mjs` (new)
- `studio/core.mjs`, `studio/backup.mjs`, `studio/production-bridge.mjs`
- `tests/atlas-aegis-attestation.test.mjs` (new)
- `docs/atlas-production-architecture.md`, `docs/command-center/aegis/SECURITY_REGISTER.md`, `docs/command-center/RISK_REGISTER.md`, `docs/command-center/MISSION_REGISTRY.md`, `docs/mission-016-report.md`

## 4. Recommended Next Mission
- **Mission `017` (`AEGIS` Closeout):** Final public export/DOM/supply-chain regression guards, full AEGIS phase closure, and **SENTINEL** activation handover (`018–020`).
