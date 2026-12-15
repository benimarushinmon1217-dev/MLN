# MLN Future Mission Completion Contract

Authoritative governance requirement established under **LAUNCHPAD-FINAL** (`origin/main`).

## Core Principle

> **A successful GitHub merge must not be represented as successful local operational synchronization.**

The permanent authoritative operator workspace is `D:\Ramoel\PORTFOLIO\MLN`. Temporary verification environments (`MLN-operator-ready`, `MLN-unified-preview`, `MLN-launchpad-final`, etc.) are not permanent competing sources of truth.

## Mandatory Reporting Fields

Every future integrated engineering campaign must inspect and explicitly report all seven fields below before declaring operational completion:

1. **Final `origin/main` commit** (full 40-character SHA).
2. **Authoritative operator workspace (`D:\Ramoel\PORTFOLIO\MLN`) commit** (full 40-character SHA and branch).
3. **Synchronization status** (`current`, `behind`, `ahead`, `diverged`, or `unknown` via `node studio/workstation.mjs freshness` / `node studio/update-workflow.mjs`).
4. **Owner content preservation status** (SHA-256 verification of all `ownerControlled` files in `src/content/approved.json` and `public/images/*`).
5. **Private operational state preservation status** (`.atlas/` drafts, config, operational history, and Ed25519 key custody).
6. **Preview rebuild status** (whether `out/` exists, build mode, and whether `out/` is fresh relative to `src/content/approved.json` and `HEAD`).
7. **Release candidate freshness status** (`hasCandidate`, `candidateId`, `candidateCurrent`, `candidateVerified`, `stale`).

## Controlled Update Safeguards

- Never run destructive `git pull`, `git reset --hard`, `git clean`, forced checkout, or automatic stash operations against `D:\Ramoel\PORTFOLIO\MLN`.
- Always run `npm run studio:update` (dry-run) before applying an engineering update, and create a verified encrypted `.atlas` backup before cutover.
- Never commit or push private `.atlas/` data, signing keys, or uncommitted owner-controlled content.
