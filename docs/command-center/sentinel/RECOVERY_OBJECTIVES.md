# SENTINEL RECOVERY OBJECTIVES

- **Workstation Content RPO:** `0` committed/approved data loss; `<= 1` active edit session for auto-saved drafts via `.atlas/draft-checkpoints/` and encrypted `.atlas` backups. *(Verified in Mission `019` `atlas-sentinel-recovery.test.mjs`: `0` SHA-256 mismatches across `src/content/approved.json`, `.atlas/draft.json`, and `.atlas/production/state.json`.)*
- **Workstation Recovery RTO:** `< 15 minutes` to restore full ATLAS authoring state onto a clean Windows workstation from an encrypted `.atlas` backup + Git checkout. *(Measured automated clean-restore drill in Mission `019` completed in `< 10` seconds for fixture workspace; well within `< 15 minute` operational ceiling including fresh Ed25519 candidate re-signing.)*
- **Public Site Availability Posture:** Once statically hosted, `100%` independent of workstation uptime; rollback target `< 2 minutes` via retained provider version history.
