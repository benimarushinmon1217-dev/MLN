# MLN MAIN COMMAND CENTER — Master Engineering Governance

**Authority:** Master Engineering Governance for Modern Life Network (MLN)
**Active Baseline:** Mission 014-C Consolidation (`codex/atlas-consolidation-014c` over `origin/main` `04601fe`)
**Strategic Posture:** Pre-Launch Holding Mode (`PHP 600–2,000/yr` domain-only target; zero mandatory recurring SaaS/CMS/DB fees)

---

## 1. Command Center Structure

Modern Life Network operates under four engineering command centers:

| Command Center | Scope | Current Status | Directory |
| --- | --- | --- | --- |
| **MAIN COMMAND CENTER** | Master engineering governance, roadmap, risk/debt registers, release gates, cross-mission handovers | **ACTIVE** | [docs/command-center/](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/README.md) |
| **AEGIS** | Cybersecurity, threat modeling, SSRF/XSS/CSRF/path-containment hardening, integrity attestation, dependency supply-chain | **STANDBY — NEXT (Missions 015–017)** | [aegis/CHARTER.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/aegis/CHARTER.md) |
| **SENTINEL** | Reliability, crash/power-loss resilience, backup restore drills, lock contention recovery, DR | **STANDBY (Missions 018–020)** | [sentinel/CHARTER.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/sentinel/CHARTER.md) |
| **POLARIS** | Public showroom refinement, SILVA/APEX UX polish, content-operator clarity, conversion fidelity | **STANDBY (Missions 021–023)** | [polaris/CHARTER.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/polaris/CHARTER.md) |

---

## 2. Authoritative Governance Registers

- [MASTER_ROADMAP.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/MASTER_ROADMAP.md) — Provisional mission sequence, ATLAS Development Freeze Policy, and activation boundaries
- [ENGINEERING_STATUS.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/ENGINEERING_STATUS.md) — Current subsystem health, verified metrics, and workspace reconciliation
- [SYSTEM_INVENTORY.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/SYSTEM_INVENTORY.md) — Complete inventory of runtime, Studio, build, verification, and private operational layers
- [MISSION_REGISTRY.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/MISSION_REGISTRY.md) — Historical and planned mission ledger (`001`–`030+`)
- [RISK_REGISTER.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/RISK_REGISTER.md) — Active engineering, operational, security, and content risks
- [TECHNICAL_DEBT.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/TECHNICAL_DEBT.md) — Tracked debt items and deferred cleanup boundaries
- [ARCHITECTURE_DECISIONS.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/ARCHITECTURE_DECISIONS.md) — Authoritative ADRs preserving static-export and local-first boundaries
- [ACCEPTANCE_CRITERIA.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/ACCEPTANCE_CRITERIA.md) — Standardized mission-completion evidence rules
- [RELEASE_GATES.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/RELEASE_GATES.md) — Mandatory verification gates before preview, consolidation, or future launch
- [HANDOVER_TEMPLATE.md](file:///D:/Ramoel/PORTFOLIO/MLN/docs/command-center/HANDOVER_TEMPLATE.md) — Standard template for cross-mission and cross-command handovers

---

## 3. Non-Negotiable Governance Rules

1. **No Silent Scope Creep:** Standby command centers (AEGIS, SENTINEL, POLARIS) do not begin execution until explicitly activated.
2. **Owner Content & Private State Separation:** `src/content/approved.json` (pending company copy), pending `public/images/*` assets, `.atlas/` operator data, and `.atlas/trash/mission-005/` remain strictly separated from engineering consolidation commits unless explicitly authorized.
3. **Zero Unauthorized External Side Effects:** No domain purchases, DNS edits, Cloudflare/Vercel deployments, or remote `git push` operations without explicit owner authorization.
4. **Evidence Over Claims:** Every status upgrade requires reproducible command output, non-weakened assertions, and verified clean-checkout behavior.
