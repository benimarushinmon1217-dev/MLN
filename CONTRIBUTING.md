# Contributing to Modern Life Network (MLN)

This repository (`benimarushinmon1217-dev/MLN`) is a **public** corporate showroom and local-first authoring codebase governed by [docs/command-center/README.md](docs/command-center/README.md).

## 1. Engineering Mission & Pull Request Workflow

Every substantial engineering change (human or agent-driven) follows this integrated sequence:

1. **Inspect state:** Check `git fetch origin --prune`, `origin/main`, and [MASTER_ROADMAP.md](docs/command-center/MASTER_ROADMAP.md) (including the **ATLAS Development Freeze Policy**).
2. **Track with an Issue:** Create or reuse a GitHub Issue using `.github/ISSUE_TEMPLATE/` and link it in the PR (`Closes #<id>`).
3. **Isolate in a Worktree:** Branch from verified `origin/main` in a dedicated worktree (for example, `git worktree add ..\MLN-<task> -b <type>/<slug> origin/main`) so any local operator workspace remains untouched.
4. **Atomic Commits:** Keep commits focused, logical, and free of generated artifacts (`out/`, `.next/`, `.test-dist/`) or local state (`.atlas/`).
5. **Verify Locally:** Run `npm run lint`, `npm run typecheck`, `npm test` (with `ATLAS_TEST_FFMPEG` when testing media transcoding), and `npm run verify:release -- --preview` (plus browser checks when UI/scripts change). See [RELEASE_GATES.md](docs/command-center/RELEASE_GATES.md).
6. **Public-Repo Safety Screen:** Inspect `git diff --name-only origin/main..HEAD` to ensure **zero** owner-pending copy (`src/content/approved.json`), pending `public/images/*`, draft `public/media/*`, `.atlas/` state, credentials, or internal-only data are included.
7. **Open a Pull Request:** Target `main` using `.github/PULL_REQUEST_TEMPLATE.md`, verify `preflight` CI passes, and **wait for explicit owner authorization** before merging.

## 2. GitHub Contribution & Achievement Hygiene

MLN tracks legitimate open-source engineering progression (such as Pull Shark, Quickdraw, and genuine collaboration milestones) strictly through real engineering deliverables:

- **Never** manufacture empty commits, split artificial PRs, fabricate issues, or generate synthetic collaborator/discussion activity.
- **Never** bypass CI checks, security controls, or owner merge approvals.
- **Never** enable GitHub Discussions, change repository visibility, or configure external deployment integrations without explicit owner authorization.
