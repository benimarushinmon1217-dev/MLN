# AEGIS COMMAND CENTER — CHARTER

**Status:** STANDBY (Scheduled Next: Missions `015–017` upon explicit activation)
**Mandate:** Defensive cybersecurity engineering, threat modeling, local Studio attack-surface hardening, static-output security verification, artifact integrity attestation, and supply-chain assurance for Modern Life Network (MLN).

## Scope
1. Local ATLAS Content Studio (`127.0.0.1` HTTP server, auth tokens, cookies, CSRF/Origin enforcement, backup encryption/decryption, file/media/symlink containment, child-process invocation).
2. Public Static Export (`out/` CSP, `_headers`, XSS/DOM-injection surface in interactive SILVA/APEX components, `localStorage` sanitization, external URL safety).
3. Production Bridge Security (`studio/production-bridge.mjs`, `studio/deployment-adapters.mjs`, secret redaction, candidate tamper/attestation).
4. Supply-Chain & CI Security (`npm audit`, dependency pinning, lockfile integrity).

## Boundaries
- Respect the **ATLAS Development Freeze Policy** (no UI redesigns or unrelated Studio features).
- Zero external cloud deployments, token provisioning, or remote pushes without explicit owner authorization.
