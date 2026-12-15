# MLN Corporate Handover Sign-Off Checklist

Use this checklist when transferring operational ownership from engineering to Modern Life Network Incorporated (MLN) staff.

## 1. Engineering Deliverables Ready (Verified in LEGACY Missions 026–027)
- [x] Hardened non-technical Windows launcher (`Launch Content Studio.cmd`) with prerequisite checks.
- [x] Non-Git encrypted backup support (`studio/backup.mjs` `LEG-026-01`).
- [x] Complete 18-document corporate operations package (`docs/command-center/operations/`).
- [x] 19 actionable incident response runbooks (`INCIDENT_RESPONSE_RUNBOOKS.md`).
- [x] Same-host clean-room installation, disaster-recovery (`55.84s` RTO), Ed25519 custody, simulated operator, and synthetic quarantine SOP drills completed.
- [x] Independent Engineering Audit Handover (`docs/command-center/assurance/ACTIVATION_HANDOVER.md`) prepared in STANDBY.
- [x] All `32/32` protected local files preserved untouched; Pre-Launch Holding Mode active (`productionEnabled: false`).

## 2. Pending Corporate / Owner Actions Required Before Operational Independence
- [ ] **Assign Named Personnel** to every role in [RESPONSIBILITY_MATRIX.md](./RESPONSIBILITY_MATRIX.md).
- [ ] **Provision Physical Corporate Windows 10/11 Workstation** with BitLocker disk encryption, Node.js 24 LTS, FFmpeg, and explicit `icacls` NTFS ACL hardening on `.atlas/production/keys/`.
- [ ] **Execute First Independent Physical PC Install & Restore Rehearsal** following [WORKSTATION_INSTALLATION.md](./WORKSTATION_INSTALLATION.md) and [BUSINESS_CONTINUITY_PLAN.md](./BUSINESS_CONTINUITY_PLAN.md).
- [ ] **Approve Proposed Backup & Retention Policy** ([BACKUP_AND_RETENTION_POLICY.md](./BACKUP_AND_RETENTION_POLICY.md)), acquire external 3-2-1 backup media, and establish dual-custody passphrase escrow.
- [ ] **Complete Real Staff Training & Sign-Off** for Sessions A–D ([STAFF_TRAINING_GUIDE.md](./STAFF_TRAINING_GUIDE.md)).
- [ ] **Decide on Deferred Owner-Gated Items:**
  - `TD-01`: Disposition of legacy open PR `#7`.
  - `TD-02`: Formal authorization or continued retention of the 4 quarantined personal photos in `.atlas/trash/mission-005/`.
  - Aggregate `4 MiB` image budget governance (`3.8%` headroom remaining).
  - Official approval of all company content, product specifications, and executive portraits.
- [ ] **Authorize Independent Engineering Audit (Missions 028–029)** when ready, prior to any future production launch authorization.
- [ ] **Separate Future Launch Authorization** (domain purchase, DNS, Cloudflare Pages project, live HTTP Range `206` check, physical Android/iOS/macOS verification, exiting Pre-Launch Holding Mode).

## Sign-Off Record
| Role | Name | Signature / Approval Reference | Date |
| :--- | :--- | :--- | :--- |
| Executive Owner | *(Pending assignment)* | | |
| Technical Administrator | *(Pending assignment)* | | |
| Security & Key Custodian | *(Pending assignment)* | | |
| Backup & Continuity Custodian | *(Pending assignment)* | | |
| Content Operator(s) | *(Pending assignment)* | | |
