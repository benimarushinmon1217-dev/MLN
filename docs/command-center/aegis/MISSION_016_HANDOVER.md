# AEGIS MISSION 016 HANDOVER — ATTESTATION & TOCTOU HARDENING

**From:** Mission `015` (`AEGIS` Threat Model Audit & Defensive Hardening, PR `#13` merged)
**To:** Mission `016` (`AEGIS` — Standby awaiting explicit owner authorization)
**Authoritative `origin/main`:** `1b7b2fb6f76cfd17d2df7a2e78cd461c0f79f269`
**Governance Reference:** [aegis/CHARTER.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/aegis/CHARTER.md), [aegis/SECURITY_REGISTER.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/aegis/SECURITY_REGISTER.md), [MASTER_ROADMAP.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/MASTER_ROADMAP.md)

---

## 1. Primary Objectives for Mission `016`
1. **Resolve `SEC-01` (Offline Release-Candidate Cryptographic Attestation):**
   - Design and implement lightweight, offline-capable detached attestation/verification for `.atlas/production/candidates/<id>/manifest.json` (e.g., local workstation Ed25519 or HMAC key stored strictly outside repo/exports in `.atlas/`, zero network or SaaS dependency) while keeping `verifyCandidate()` backward-compatible and preserving ATLAS 2.0 UI freeze.
2. **Follow-On Symlink / Windows Junction & TOCTOU Verification (`TM-02` Deepening):**
   - Add automated negative tests exercising symlink/junction escape attempts and concurrent write/race conditions across `studio/media-lifecycle.mjs`, `studio/backup.mjs`, and `studio/production-bridge.mjs` using isolated temp fixtures only.
3. **Follow 12-Step GitHub Engineering Workflow (`AGENTS.md` / `CONTRIBUTING.md`):**
   - Open a Mission `016` tracking issue (`security, aegis`), work in isolated `..\MLN-aegis-016` (`codex/aegis-016` from `1b7b2fb6f76cfd17d2df7a2e78cd461c0f79f269`), preserve all `32/32` protected files and Pre-Launch Holding Mode (`403` live lock), and leave the PR unmerged for owner approval.

## 2. Prohibited Operations
- No SENTINEL (`018–020`) or POLARIS (`021–023`) scope creep, no ATLAS UI redesign, no external deployments, and no modification of owner-controlled files.
