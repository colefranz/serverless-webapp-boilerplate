# Architecture

Local-first, browser-only static PWA. User records live in IndexedDB behind app-owned ports; device settings live in `localStorage`; no server exists in the app path.

## Invariants

- **Workspace build order is contracts first.** `@branz/contracts` owns the wire format; its `prepare` script builds `dist` on install, and the root build runs contracts before `apps/web`. `@branz/local-first` is consumed as a pinned GitHub dependency (`git+https://github.com/colefranz/local-first.git#83162ca55898925ce728d2cd348ecda8a9a3e97c`) and provides storage, settings, and backup mechanisms only.
- **Snapshot shape and storage schema are app-owned.** `@branz/contracts` defines the wire format; `@branz/local-first` provides mechanisms only (storage, settings, backup transports).
- **Secrets in snapshots follow transport capability.** Snapshots currently contain no secrets. Local file and clipboard transports declare `carriesSecrets: true` (package default semantics); remote or untrusted transports declare `carriesSecrets: false`. Future BYOK keys are excluded via the app `keyPolicy` when `transport.carriesSecrets === false`.
- **Device-local settings stay out of backups.** Non-backup configuration uses `localStorage` via `@branz/local-first/settings`.
- **Tailwind utilities layer above MUI.** MUI styles are emitted inside `@layer mui`; `globals.css` declares `@layer theme, base, mui, components, utilities;` before importing Tailwind so utility classes can override MUI typography and components.
- **One base path normalizer.** `apps/web/src/lib/base-path.ts` trims, strips trailing slashes, and guarantees a leading `/`; it is reused by `next.config.ts`, client `withBasePath`, the preview server, and Playwright base URLs.
- **Tombstones are preserved.** `deletedAt` records survive export and reconciliation so deletes cannot be resurrected.
- **Storage stays physical.** Domain semantics live in app core modules; transaction callbacks must not await unrelated async work.
- **IndexedDB physical schema is pinned by fixture.** `V1_SCHEMA_FIXTURE` in `apps/web/src/core/storage/indexed-db/v1-fixture.ts` mirrors the v1 store, key path, and index; schema changes require a new version and fixture.

## Scope

Chunk 1 ships the static-export scaffold, contracts package, and test tooling. The web manifest and service worker are explicitly deferred to later chunks.
