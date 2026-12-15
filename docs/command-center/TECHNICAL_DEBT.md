# MLN TECHNICAL DEBT REGISTER

| ID | Area | Description | Priority | Assigned Window | Notes |
| --- | --- | --- | --- | --- | --- |
| **TD-01** | Public CSS (`src/app/globals.css`) | Remaining stylesheet size (~7,148 lines / ~1,499 rules after Stage 1 cleanup in Mission 004). | Low (Deferred) | **POLARIS / Future** | Explicitly deferred by owner in Mission 005 to prioritize substantive engineering; do not initiate speculative CSS rewrites. |
| **TD-02** | Quarantine Vault (`.atlas/trash/mission-005/`) | 4 superseded personal-photo assets remain recoverably quarantined pending final owner disposal decision. | Low | **Owner / Ops** | Never permanently delete without explicit owner sign-off. |
| **TD-03** | Studio UI Playwright Matrix | `verify:studio-browser` exercises desktop & mobile flows; expanded accessibility/keyboard-trap matrix can be deepened. | Medium | **POLARIS (`021–023`)** | Keep existing assertions intact; expand without breaking ATLAS Freeze Policy. |
| **TD-04** | Release Candidate Signing | `manifest.json` relies on SHA-256 tamper detection rather than asymmetric signature verification. | Medium | **AEGIS (`015–017`)** | Evaluate lightweight local key or detached verification compatible with offline workstation. |
| **TD-05** | Hosting Edge Range Support | Workers Static Assets `200 OK` vs `206 Partial Content` on `.mp4` Range requests untested against live edge. | Medium | **Future External Staging** | Evaluate Cloudflare Pages vs Worker Range handler when external staging is authorized. |
