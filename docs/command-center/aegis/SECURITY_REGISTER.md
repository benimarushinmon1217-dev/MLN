# AEGIS SECURITY REGISTER

| ID | Finding / Item | Severity | Status | Reference |
| --- | --- | --- | --- | --- |
| **SEC-01** | Release candidate integrity & workstation-local Ed25519 detached attestation (`studio/attestation.mjs`), symlink/junction containment (`assertRegularDirectory`, `regularFile`), and private key isolation (`backup.mjs`). | Medium | **MITIGATED (WORKSTATION-LOCAL ED25519, Mission `016`)** | `studio/attestation.mjs`, `studio/production-bridge.mjs`, `tests/atlas-aegis-attestation.test.mjs`; external CA/HSM production signing remains out of pre-launch scope |
| **SEC-02** | Loopback HTTP `Host` header, DNS rebinding, `Origin`/`Sec-Fetch-Site` CSRF, and `timingSafeEqual` auth checks. | Medium | **MITIGATED & VERIFIED (Mission `015`)** | `studio/server.mjs`, `studio/static.mjs`, `tests/atlas-aegis-security.test.mjs` |
| **SEC-03** | Studio UI DOM rendering (`studio/ui/*.js`) and public content link sanitization (`src/content/schema.mjs`). | Medium | **AUDITED & VERIFIED (Mission `015`)** | Zero `innerHTML` sinks in `studio/ui/*.js`; `javascript:`/`data:` rejected |
| **SEC-04** | Backup `.atlas` encryption/decryption KDF (`scrypt` `N=65536,r=8,p=1`), `aes-256-gcm` AAD/tag, and path containment. | High | **AUDITED & VERIFIED (Mission `015`)** | `studio/recovery-archive.mjs`, `studio/backup.mjs`, `tests/atlas-aegis-security.test.mjs` |
| **SEC-05** | `npm audit --omit=dev` & full dependency tree supply-chain baseline (`0` vulnerabilities). | Info | **VERIFIED (Mission `015`)** | `package-lock.json` |
