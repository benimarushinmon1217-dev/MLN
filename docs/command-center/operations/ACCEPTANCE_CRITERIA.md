# LEGACY Operational Acceptance Criteria

Status vocabulary: `VERIFIED`, `PARTIALLY VERIFIED`, `NOT VERIFIED`, `DEFERRED`, `BLOCKED`.

| ID | Criterion | Evidence Requirement | Current Status |
| :--- | :--- | :--- | :--- |
| `OP-AC-01` | Clean-room installation on non-Git path with spaces succeeds without developer-machine assumptions. | Same-host isolated clean-room drill (`npm ci`, `doctor`, `build:preview`, Studio start). Independent physical corporate PC not yet tested. | `PARTIALLY VERIFIED` |
| `OP-AC-02` | Non-technical Windows launcher validates Node `>= 24`, `node_modules`, and `studio/server.mjs` without silent installs or admin escalation. | Hardened `Launch Content Studio.cmd` + permanent static & runtime regression tests (`tests/atlas-legacy-portability.test.mjs`). | `VERIFIED` |
| `OP-AC-03` | Restored non-Git workstation can create and verify encrypted `.atlas` backups. | `LEG-026-01` (`walkWorkspaceFiles()` in `studio/backup.mjs`) + regression test + synthetic drill. | `VERIFIED` |
| `OP-AC-04` | Full workstation-loss recovery from encrypted backup achieves byte-exact state parity within 15-minute clean-room RTO. | Synthetic recovery drill (`55.84s` total clean-room recovery; 100% SHA-256 parity across `approved.json`, `draft.json`, `schedules/jobs.json`, `production/state.json`, `public/media/`). | `PARTIALLY VERIFIED` *(same-host synthetic)* |
| `OP-AC-05` | Ed25519 signing-key lifecycle (init, rotation, mismatch fail-closed, corrupt/missing fail-closed) and Windows NTFS ACL behavior are verified and documented. | Drill 3 + `icacls.exe` evidence + `tests/atlas-legacy-portability.test.mjs` + `SIGNING_KEY_CUSTODY.md`. | `VERIFIED` |
| `OP-AC-06` | Complete role-based documentation package (`docs/command-center/operations/`) exists, contains zero developer paths/secrets, and matches exact ATLAS UI labels. | Cross-linked 18-document package + agent-led simulated operator exercise against isolated Studio. Real human staff training pending. | `PARTIALLY VERIFIED` *(simulated operator)* |
| `OP-AC-07` | All 19 operational incident runbooks are documented with clear untested-hosting disclaimers where applicable. | `INCIDENT_RESPONSE_RUNBOOKS.md` covering all 19 scenarios. | `VERIFIED` |
| `OP-AC-08` | Aggregate 4 MiB image budget headroom (`4,035,025 / 4,194,304 B`, `3.8%` remaining) is analyzed honestly without auto-raising budgets. | `MEDIA_PREPARATION_GUIDE.md` + `npm run verify:budgets` passing at existing thresholds. | `VERIFIED` |
| `OP-AC-09` | Quarantined media disposal SOP is verified against a synthetic batch while real `.atlas/trash/mission-005/` files remain untouched (`TD-02` deferred). | Synthetic quarantine SOP drill + 32/32 protected-file SHA-256 verification. | `VERIFIED` |
| `OP-AC-10` | Master governance updated and Independent Engineering Audit Handover (`docs/command-center/assurance/ACTIVATION_HANDOVER.md`) prepared in STANDBY. | Updated `MASTER_ROADMAP.md`, `ENGINEERING_STATUS.md`, `MISSION_REGISTRY.md`, `RISK_REGISTER.md`, `TECHNICAL_DEBT.md`, and `ACTIVATION_HANDOVER.md`. | `VERIFIED` |
| `OP-AC-11` | Real corporate staff certification, company policy approval, physical corporate PC verification, and live hosting verification. | Requires company staff, physical workstation, and owner launch authorization. | `NOT VERIFIED` / `DEFERRED` |
