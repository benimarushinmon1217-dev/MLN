# AEGIS ACCEPTANCE CRITERIA (MISSIONS 015–017)

1. All `TM-01` through `TM-06` surfaces audited with documented evidence and negative security tests.
2. Zero unmitigated High/Critical findings in `SECURITY_REGISTER.md`.
3. `backup.mjs` cryptography, `server.mjs` loopback/CSRF/Host checks, `media-lifecycle.mjs` symlink/TOCTOU guards, and `studio/ui/` XSS sinks verified with automated regression tests.
4. `npm audit --omit=dev` reports zero unresolved high/critical runtime vulnerabilities.
5. All ATLAS Freeze Policy boundaries and owner-protected files (`PROTECTED_BASELINE.json`) preserved `0` mismatches.
