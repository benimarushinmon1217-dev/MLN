# SENTINEL RECOVERY OBJECTIVES

- **Workstation Content RPO:** `0` committed/approved data loss; `<= 1` active edit session for auto-saved drafts via `.atlas/draft-checkpoints/` and encrypted `.atlas` backups.
- **Workstation Recovery RTO:** `< 15 minutes` to restore full ATLAS authoring state onto a clean Windows workstation from an encrypted `.atlas` backup + Git checkout.
- **Public Site Availability Posture:** Once statically hosted, `100%` independent of workstation uptime; rollback target `< 2 minutes` via retained provider version history.
