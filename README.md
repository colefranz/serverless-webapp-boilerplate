# Local-First Boilerplate

A local-first, browser-only Next.js 16 static-export PWA. User records live in IndexedDB behind app-owned ports, device settings live in `localStorage`, and there is no backend server in the app path.

## Stack

- Next.js 16 App Router with `output: 'export'` and `trailingSlash: true`
- React 19, MUI 9 + Emotion, Tailwind CSS 4 (mobile-first)
- Zod 4 contracts (`@branz/contracts`) and TanStack Query 5
- `@branz/local-first` for storage, settings, snapshot lifecycle, restore, and backup mechanisms
- Vitest unit/integration tests, Playwright E2E, Service Worker precache, web manifest

## Theme

The MUI dark theme, Quicksand typography, and shared component styling live in `apps/web/src/app/theme.ts`. Palette tokens live in `apps/web/src/lib/theme-colors.ts`; update `primary` and `secondary` there to rebrand the app, and `canvas` to change the web manifest and browser theme color.

## Prerequisites

- Node.js matching `.nvmrc` (`lts/lithium`; root `engines` requires Node 26 or newer)
- npm (used for the workspace lockfile)

Install with `npm ci`. The `@branz/contracts` `prepare` script builds its `dist` on install.

## `@branz/local-first` dependency

`@branz/local-first` is consumed from the `0.2.0` GitHub release tarball:

```json
"@branz/local-first": "https://github.com/colefranz/local-first/releases/download/0.2.0/branz-local-first-0.2.0.tgz"
```

The tarball contains the built `dist/`, so installs need no git dependency or SSH/HTTPS URL rewriting. It is package-schema-agnostic and provides storage, settings, snapshot lifecycle, restore, and backup mechanisms only. Domain logic, snapshot shape, storage schema, merge/redaction policy, restore messages, and React wiring stay app-owned in `@branz/contracts` and `apps/web/src/core`.

## Scripts

Run commands from the repository root.

| Command                                         | Purpose                                                                             |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run build`                                 | Builds `@branz/contracts`, then `apps/web` (`next build` + Service Worker manifest) |
| `npm test`                                      | Builds `@branz/contracts` and runs all workspace unit tests                         |
| `npm run test -w web -- <pattern>`              | Focused web unit test by pattern                                                    |
| `npm run test -w @branz/contracts -- <pattern>` | Focused contracts test by pattern                                                   |
| `npx tsc --noEmit -p apps/web/tsconfig.json`    | Web typecheck                                                                       |
| `npm run lint -w web`                           | Web ESLint                                                                          |
| `npm run format:check`                          | Prettier check across the repo                                                      |
| `npm run format`                                | Prettier write                                                                      |
| `npm run test:e2e`                              | Playwright E2E against the built preview                                            |
| `npm run preview -w web`                        | Serve the static export locally                                                     |

Build order matters: `@branz/contracts` builds before `apps/web`, and `npm run build -w web` assumes contracts are already built (root `npm run build` handles both). The static export is written to `apps/web/out`. The preview server serves that directory on `http://localhost:3101` (override with `PREVIEW_PORT` and `PREVIEW_HOST`), including the configured base path.

## GitHub Pages base path

Set `NEXT_PUBLIC_BASE_PATH` (for example `/boilerplate`; empty for root hosting). The value is normalized to a leading slash without trailing slashes and is inlined at build time into Next.js output, the web manifest, Service Worker registration, and Playwright's base URL. **Rebuild after changing it.**

Environment variables are read from `apps/web/.env` by Next.js, the preview server, and Playwright (`loadEnvConfig` in `apps/web/playwright.config.ts` and `apps/web/scripts/serve-export.mjs`). Either pass the variable inline or create a temporary `apps/web/.env` (never commit it):

```sh
NEXT_PUBLIC_BASE_PATH=/boilerplate npm run build
NEXT_PUBLIC_BASE_PATH=/boilerplate npm run preview -w web
NEXT_PUBLIC_BASE_PATH=/boilerplate npm run test:e2e
```

```sh
printf 'NEXT_PUBLIC_BASE_PATH=/boilerplate\n' > apps/web/.env
npm run test:e2e
rm apps/web/.env
```

Playwright's web server builds the contracts and web export and starts the preview server using the same environment, so prefixed E2E runs against the prefixed export. See `.env.example` for the non-secret variables.

## PWA and Service Worker

- Registration is production-only (`process.env.NODE_ENV === 'production'`) in `ServiceWorkerRegistrar`, registering `withBasePath('/sw.js')` with `withBasePath('/')` scope.
- `npm run build -w web` (and root `npm run build`) runs `scripts/generate-sw-manifest.mjs` after `next build`. It scans `out/` (excluding `sw.js`, source maps, and dotfiles), and injects a sorted precache list plus a SHA-256 version over file paths, contents, and the `public/sw.js` template into `out/sw.js`.
- The cache name is `local-first-boilerplate-<version>`, so any exported content or template change creates a new cache. Old prefixed caches are deleted on activate, and the new worker calls `skipWaiting` and `clients.claim`.
- Precache responses are fetched with `cache: 'reload'` and validated (`response.ok`) before writing; a precache failure rejects installation without touching the active cache.
- Navigations are network-first with cached route/trailing-slash alias fallback; the scope root falls back to the cached index and other paths to cached `404.html`. Other same-origin scope assets are cache-first. Cross-origin, out-of-scope, and `sw.js` requests are left to the network.
- `apps/web/public/.nojekyll` is copied into the export so GitHub Pages serves the files directly.
- `.github/workflows/deploy-pages.yml` builds with the Pages base path, runs format check, lint, typecheck, and unit tests in the test job, runs Playwright against the prefixed export, and gates deployment on build, test, and E2E.

## Snapshots, backups, and secrets

- Snapshots contain only storage records and their tombstones; no secrets and no device settings. The allowed `storageSnapshotSchema` fields are `version`, `exportedAt`, and each item's `id`, `name`, `notes`, `createdAt`, `updatedAt`, and `deletedAt`.
- `createSnapshotEngine` from `@branz/local-first/snapshot` owns export timestamping, validation-ceiling orchestration, staged parsing, apply ordering, and applied events; app callbacks in `core/snapshot/snapshot.ts` own schema, merge, key policy, and preview/outcome shapes.
- `createRestoreController` owns restore state and stale-request protection; `hooks/useSnapshotRestore.ts` adapts it to React and `core/snapshot/restore-messages.ts` supplies app-owned messages and error mapping.
- File and clipboard transports declare `carriesSecrets: true`. The clipboard transport encodes snapshots as `lfb1.` transfer codes.
- `snapshot.keyPolicy.forTransport(snapshot, capability)` returns the snapshot unchanged when `carriesSecrets` is true. Otherwise it validates with `storageSnapshotSchema` (throwing `InvalidSnapshotError` on failure) and returns a fresh object containing only the allowlisted fields, stripping unknown fields without mutating the input.
- Device settings use `localStorage` via `@branz/local-first/settings` and are excluded from snapshots.
- Imported records dated in the future are rejected relative to a clock ceiling; rejected input leaves local data and emitted events unchanged.

## BYOK extension guidance

- Keep API keys in device-local storage outside the `storageSnapshotSchema` allowlist and never in exported snapshots.
- Only transports declaring `carriesSecrets: true` may carry secret-bearing data; non-secret transports receive the allowlisted projection.
- Never commit keys. Do not put secrets in `NEXT_PUBLIC_*` variables, which are public build-time values.
- Wire client-side SDK calls (for example `@google/genai`) browser-only, in client components/effects; the static export has no server route to proxy secrets.

## Sync extension point

There is no built-in sync or backend. Use the headless `reconcile` primitive (`snapshot.reconcile(local, incoming)`) to merge snapshots: union by item id, newest `updatedAt` wins, tombstone wins ties, then canonical JSON lexicographic tiebreak, with the later `exportedAt`. Applying a remote snapshot replaces storage with `origin: 'remote'` and emits a single `SnapshotAppliedEvent`; providers subscribe once and invalidate caches. Local writes invalidate through `onWrite`. Any future sync adapter should use these storage ports and primitives without depending on React.
