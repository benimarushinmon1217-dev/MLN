# MLN Corporate Operations & Knowledge Transfer Package

**Initiative:** LEGACY (Missions 026–027)  
**Scope:** Operational sustainability, workstation portability, business continuity, role-based manuals, incident runbooks, media/performance sustainability, cost modeling, and staff handover for Modern Life Network Incorporated (MLN).  
**Current Posture:** Pre-Launch Holding Mode (`holdingMode: true`, `productionEnabled: false`). No live public hosting or domain is activated.

## Document Index

### Foundation & Governance
- [CHARTER.md](./CHARTER.md) — Operational sustainability mandate, boundaries, and non-goals.
- [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md) — Evidence-backed acceptance criteria and verification matrix.
- [RESPONSIBILITY_MATRIX.md](./RESPONSIBILITY_MATRIX.md) — Role-based duties, company-approval gates, and procedural vs. software permission boundaries.
- [HANDOVER_CHECKLIST.md](./HANDOVER_CHECKLIST.md) — Sign-off checklist for corporate handover and operational ownership.

### Operator & Administrator Manuals
- [QUICK_START.md](./QUICK_START.md) — One-page day-one orientation for non-technical content operators.
- [CONTENT_OPERATOR_MANUAL.md](./CONTENT_OPERATOR_MANUAL.md) — Step-by-step everyday guide aligned to exact ATLAS Content Studio UI labels.
- [TECHNICAL_ADMINISTRATOR_MANUAL.md](./TECHNICAL_ADMINISTRATOR_MANUAL.md) — Installation, maintenance, diagnostics, verification, and release-bridge administration.
- [STAFF_TRAINING_GUIDE.md](./STAFF_TRAINING_GUIDE.md) — Structured training curriculum (Sessions A–D) and per-role competency checklists.

### Portability, Continuity, Security & Media
- [WORKSTATION_INSTALLATION.md](./WORKSTATION_INSTALLATION.md) — Clean-room Windows workstation installation and prerequisite setup.
- [DISTRIBUTION_MANIFEST.md](./DISTRIBUTION_MANIFEST.md) — Handover package contents, exclusions, and integrity verification.
- [PORTABILITY_REGISTER.md](./PORTABILITY_REGISTER.md) — Portability audit findings, remediations (`LEG-026-01` through `LEG-026-05`), and remaining limitations.
- [BUSINESS_CONTINUITY_PLAN.md](./BUSINESS_CONTINUITY_PLAN.md) — Workstation-loss recovery procedure, measured clean-room RTO, and scope boundaries.
- [SIGNING_KEY_CUSTODY.md](./SIGNING_KEY_CUSTODY.md) — Ed25519 release-attestation key lifecycle, rotation, backup exclusion, and Windows NTFS ACL hardening.
- [BACKUP_AND_RETENTION_POLICY.md](./BACKUP_AND_RETENTION_POLICY.md) — Proposed 3-2-1 backup cadence, encryption, password custody, and restore-drill policy *(awaiting company approval)*.
- [MEDIA_PREPARATION_GUIDE.md](./MEDIA_PREPARATION_GUIDE.md) — Image/video/PDF preparation standards and 4 MiB aggregate image budget headroom analysis.
- [QUARANTINE_DISPOSAL_SOP.md](./QUARANTINE_DISPOSAL_SOP.md) — Safe verification and disposal SOP for quarantined media (`TD-02` remains deferred pending owner authorization).

### Incidents & Financial Sustainability
- [INCIDENT_RESPONSE_RUNBOOKS.md](./INCIDENT_RESPONSE_RUNBOOKS.md) — 19 actionable incident response runbooks covering workstation, Studio, media, backup, signing, and future hosting failures.
- [OPERATIONAL_COST_MODEL.md](./OPERATIONAL_COST_MODEL.md) — Annual operating cost model aligned to the PHP 600–2,000/year domain-only recurring target.

## Related Master Command Center Documents
- [MASTER_ROADMAP.md](../MASTER_ROADMAP.md)
- [ENGINEERING_STATUS.md](../ENGINEERING_STATUS.md)
- [RISK_REGISTER.md](../RISK_REGISTER.md)
- [TECHNICAL_DEBT.md](../TECHNICAL_DEBT.md)
- [Independent Engineering Audit Handover (STANDBY)](../assurance/ACTIVATION_HANDOVER.md)
