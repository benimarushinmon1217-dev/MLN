# SENTINEL FAILURE MODE REGISTER

| ID | Subsystem | Failure Mode | Current Mitigation | Planned Drill (`018–020`) |
| --- | --- | --- | --- | --- |
| **FM-01** | `.atlas/production/operation.lock` | Process killed mid-prepare/simulate leaving orphan lock | PID liveness (`ESRCH`) + lock token stale recovery | Simulate crashed PID + concurrent request contention |
| **FM-02** | `.atlas/draft.json` & `state.json` | Power loss during JSON persistence | Atomic temp-file write + rename | Verify corrupt/truncated JSON fail-closed recovery |
| **FM-03** | Encrypted Workstation Backup | Corrupt `.atlas` archive or wrong passphrase during restore | Authenticated decryption + isolated restore | Full round-trip restore drill onto clean temp workspace |
| **FM-04** | Media Lifecycle Quarantine | Crash between copy, SHA-256 verify, unlink, and manifest write | Manifest persistence + batch reconciliation | Partial failure simulation across Windows file locks |
| **FM-05** | Missing External Binaries | FFmpeg / ImageMagick missing on operator workstation | `workstation.mjs doctor` check + clear status | Verify graceful degradation when optional tools absent |
