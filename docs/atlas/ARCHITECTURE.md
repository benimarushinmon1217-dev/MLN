# Project Atlas architecture

## Decisions

The showroom and the Studio have separate entry points. `src/app` is the Next.js App Router static export. `studio/server.mjs` serves an authenticated loopback administration interface. The public runtime is a directory of static files, and the build only reads the approved source content and selected media. No Studio import enters a public component. Node.js, Git, and a browser on the authorized workstation provide the administration runtime.

Keystatic was evaluated. Its local mode offers structured editing directly on the filesystem, and its GitHub mode adds a GitHub application. Atlas needs the same approval boundary for uploads, publishing, preview, backup, and recovery. The project uses the existing typed content adapter, one validated JSON contract, and a separate local application to keep those operations under an independent state and release boundary. [Keystatic local mode](https://keystatic.com/docs/local-mode), [Keystatic GitHub mode](https://keystatic.com/docs/github-mode)

## Repository map

| Location | Purpose |
| --- | --- |
| `src/content/approved.json` | Schema-versioned showroom copy, stable records, relationships, and approved content settings |
| `src/content/schema.mjs` | Validation, URL rules, relationships, and expected public routes |
| `settings.silva` in `src/content/approved.json` | Validated SILVA channels, resource types, finder rules, and translations supplied by the showroom |
| `src/lib/content-source.ts` | One adapter consumed by approved showroom templates and the shared search index |
| `scripts/public-files.mjs` | Selects approved public files and managed media derivatives |
| `scripts/build-static.mjs` | Selects release or preview configuration, builds, and verifies the export |
| `studio/` | Local HTTP, editors, Git synchronization, publishing, backup, diagnostics, marketing and reports |
| `.atlas/` | Ignored private state, autosaves, media, release journals, backup archives and job evidence |
| `out/` | Deployable showroom artifacts |

## State and trust boundaries

Raw drafts are stored only in the private state directory. A candidate projection starts with the last locally approved JSON and applies selected records. The private preview can render the broader draft with existing templates inside its own loopback session. It uses a temporary isolated source snapshot with dotenv credentials excluded. Normal build scripts reject private preview mode on hosted providers. Public output file selection verifies media references, removes non-approved source assets and checks app routes and metadata. JSON version 1 rejects unknown fields. Future schema changes need explicit fixture migration and validation before replacing committed data.

Studio uses an expiring one-use launch grant, an HTTP-only same-site session, exact loopback Host checks, same-origin JSON mutations, a fixed static asset list and fixed command dispatch. File operations validate storage roots and identifiers. Uploaded images produce metadata-free derivatives with original files kept privately. PDFs are reconstructed as constrained static pages. Git synchronization authenticates encrypted draft capsules and refuses conflicting histories. Workstation credentials remain in Git tooling, an OS credential manager, or an injected Cloudflare read token.

Job status and operation results use an in-process serialized storage queue. Reads no longer overlap atomic replacement writes, and the active result is returned as a clone. This avoids a Windows `EPERM` rename race when Studio's polling endpoint reads the same outcome file while an operation is saving it. `tests/atlas-studio.test.mjs` repeatedly polls status across adjacent operations to guard the fix.

Publishing starts from a verified committed tree, runs release checks in a separate checkout, and stages approved JSON and referenced managed media. Review ties the content diff and static export hashes to a Git tree. Git promotion creates a new parented commit in the isolated workspace. Deployment checks the remote branch and performs a normal fast-forward push only when configured and confirmed. The production build and live verification have independent records. A local backup can restore previous candidate histories and private state without the provider.

Git, Node and all runtime Studio computations can run locally. The project targets PHP 0 in additional recurring infrastructure charges under the applicable provider limits, excluding domain renewal and professional labor. The Cloudflare Pages free plan documents up to 500 builds per month, 20,000 files and 25 MiB per asset. Archive and repository growth depend on approved media and retention. [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
