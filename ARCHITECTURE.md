# Architecture

Local-first, browser-only static PWA. User records live in IndexedDB behind app-owned ports; device settings live in `localStorage`; no server exists in the app path.

## Invariants

- **Workspace build order is contracts first.** `@branz/contracts` owns the wire format; its `prepare` script builds `dist` on install, and the root build runs contracts before `apps/web`. `@branz/local-first` is consumed as a pinned GitHub dependency (`git+https://github.com/colefranz/local-first.git#83162ca55898925ce728d2cd348ecda8a9a3e97c`) and provides storage, settings, and backup mechanisms only.
- **Snapshot shape and storage schema are app-owned.** `@branz/contracts` defines the wire format (`STORAGE_SNAPSHOT_VERSION = 1`, non-strict `storageSnapshotSchema`, so unknown fields are stripped); `@branz/local-first` provides mechanisms only (storage, settings, backup transports). Snapshots cover the `items` store, including tombstones; device-local settings are excluded.
- **Secrets in snapshots follow the explicit allowlist.** The allowed snapshot fields are the schema fields (`version`, `exportedAt`, and item `id`, `name`, `notes`, `createdAt`, `updatedAt`, `deletedAt`). `keyPolicy.forTransport` returns the snapshot unchanged when `carriesSecrets` is true; otherwise it validates via `storageSnapshotSchema` (wrapping schema failures in `InvalidSnapshotError`) and returns a fresh object containing only the explicitly picked allowlist fields, without mutating the input. Future BYOK secret fields must stay out of this allowlist and only travel over transports declaring `carriesSecrets: true`.
- **Imported records cannot be future-dated.** `validate`, `normalize`, `stage`, and `apply` reject item `createdAt`, `updatedAt`, or `deletedAt` later than a monotonic ceiling taken from `storage.clock.nextTimestamp()`, which advances the clock past accepted timestamps so an export re-imported in the same tick is not rejected; rejected input preserves local data and emitted events, and standalone `validateSnapshot` skips this check unless `now` is supplied.
- **Restore and merge have distinct semantics.** `stage`/`apply` restore by replacement (delta preview, transactional replace with `origin: 'remote'`). `reconcile` is a headless merge primitive (union by id, newest `updatedAt` wins, tombstone wins ties, then canonical JSON lexicographic tiebreak; result `exportedAt` is the later of the two) reserved for future sync.
- **Snapshot applied events invalidate exactly once.** Providers subscribe once to the snapshot applied event; listener failures are isolated so all listeners run and `apply` still resolves after commit. Storage `onWrite` invalidation reacts only to `origin === 'local'`, so remote snapshot replacement refreshes caches through the single applied event rather than `onWrite`.
- **Device-local settings stay out of backups.** Non-backup configuration uses `localStorage` via `@branz/local-first/settings`.
- **Tailwind utilities layer above MUI.** MUI styles are emitted inside `@layer mui`; `globals.css` declares `@layer theme, base, mui, components, utilities;` before importing Tailwind so utility classes can override MUI typography and components.
- **One base path normalizer.** `apps/web/src/lib/base-path.ts` trims, strips trailing slashes, and guarantees a leading `/`; it is reused by `next.config.ts`, client `withBasePath`, the preview server, and Playwright base URLs.
- **Tombstones are preserved.** `deletedAt` records survive export and reconciliation so deletes cannot be resurrected.
- **Storage stays physical.** Domain semantics live in app core modules; transaction callbacks must not await unrelated async work.
- **IndexedDB physical schema is pinned by fixture.** `V1_SCHEMA_FIXTURE` in `apps/web/src/core/storage/indexed-db/v1-fixture.ts` mirrors the v1 store, key path, and index; schema changes require a new version and fixture.

## Scope

Chunk 1 ships the static-export scaffold, contracts package, and test tooling. The web manifest and service worker are explicitly deferred to later chunks.
