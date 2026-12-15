# AEGIS SECURITY REGISTER

| ID | Finding / Item | Severity | Status | Reference |
| --- | --- | --- | --- | --- |
| **SEC-01** | `manifest.json` SHA-256 provides integrity/tamper detection, not cryptographic publisher signature. | Medium | **OPEN (Queued for AEGIS)** | `studio/production-bridge.mjs`, `RSK-01` |
| **SEC-02** | Loopback HTTP `Host` header & DNS rebinding defense needs formal verification. | Medium | **OPEN (Queued for AEGIS)** | `studio/server.mjs`, `TM-01` |
| **SEC-03** | Studio UI DOM rendering (`studio/ui/*.js`) needs full `innerHTML` / XSS sink audit. | Medium | **OPEN (Queued for AEGIS)** | `studio/ui/`, `TM-04` |
| **SEC-04** | Backup `.atlas` encryption/decryption KDF, AEAD tag verification, and restore path bounds need formal crypto review. | High | **OPEN (Queued for AEGIS)** | `studio/backup.mjs`, `TM-02` |
| **SEC-05** | `npm audit --omit=dev` & full dependency tree supply-chain baseline. | Info | **VERIFIED IN 014-C** | `RELEASE_GATES.md` |
