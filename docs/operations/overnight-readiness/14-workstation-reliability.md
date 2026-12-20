# Content Studio workstation reliability

## Results

Verified locally on Windows with Node.js 24.15.0 in the overnight development worktree. All tests used disposable directories and synthetic private state.

- A copied installation in a path containing spaces started from a different working directory using the Windows launcher. Success, simulated runtime failure, and missing dependency messages were checked.
- Fixed the launcher directory handling and an unescaped parenthesis that caused Command Prompt to fail even after a successful launch. The launcher now restores the caller's working directory.
- Studio now rejects relative and drive-root-relative state paths and reports actionable directory errors. Setup reports missing Git. An unavailable backup destination gives a clear message and leaves the last verified archive intact.
- A real Studio process bound to 127.0.0.1, rejected an unauthenticated request, and recovered a private draft after forced interruption and restart. Programmatic shutdown released the state lock. Existing tests exercised port and lock conflicts. Interrupted job records remained visible and new jobs completed.

## Verification

- Initial new tests reproduced three errors. The Windows launcher test then exposed the command parsing issue.
- Focused workstation tests passed 6 of 6.
- npm run lint and npm run typecheck passed.
- npm test passed 33 site tests and 117 Studio tests. One optional FFmpeg test was skipped because its configured binary was unavailable to the suite.

## Limits and next action

The Windows command file ran through cmd.exe with a stub runtime for launcher exit checks. The separate process test exercised the real Studio runtime. Interactive double-click and browser opening, actual UNC shares, physical drive removal, Windows ACL denial and console Ctrl+C were not verified. Backup failure used a missing destination. Test these on an authorized workstation if needed before relying on those environments.

No system settings, hosted resources, production credentials, PR #53 or Mission 030 were changed. Continue with the next local mission from this checkpoint.
