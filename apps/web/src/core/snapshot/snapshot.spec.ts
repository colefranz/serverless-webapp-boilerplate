import {
  STORAGE_SNAPSHOT_VERSION,
  type ItemRecord,
  type StorageSnapshot,
} from '@branz/contracts';
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createItemsService } from '../items';
import type { Storage, StorageWriteEvent } from '../storage';
import {
  createAppDatabase,
  type AppDatabaseOptions,
} from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import {
  EMPTY_SNAPSHOT_WARNING,
  FUTURE_SNAPSHOT_ERROR,
  InvalidSnapshotError,
  NO_ACTIVE_ITEMS_WARNING,
  createSnapshotService,
  normalizeSnapshot,
  reconcileSnapshots,
  snapshotsEqual,
  validateSnapshot,
  type SnapshotAppliedEvent,
} from './snapshot';

const ID_A = '00000000-0000-4000-8000-000000000001';
const ID_B = '00000000-0000-4000-8000-000000000002';
const ID_C = '00000000-0000-4000-8000-000000000003';
const ID_D = '00000000-0000-4000-8000-000000000004';
const ID_E = '00000000-0000-4000-8000-000000000005';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function deterministicOptions(): AppDatabaseOptions {
  const base = Date.parse('2026-12-01T10:00:00.000Z');
  let sequence = 0;
  return {
    now: () => new Date(base),
    createId: () =>
      `00000000-0000-4000-8000-${(++sequence).toString().padStart(12, '0')}`,
  };
}

function trackStorage(): { storage: Storage; events: StorageWriteEvent[] } {
  const name = `local-first-boilerplate-snapshot-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({
    ...deterministicOptions(),
    databaseName: name,
  });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return { storage, events };
}

function item(id: string, overrides: Partial<ItemRecord> = {}): ItemRecord {
  return {
    id,
    name: `Item ${id.slice(-1)}`,
    notes: '',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

function makeSnapshot(
  items: ItemRecord[],
  exportedAt = '2026-12-01T09:30:00.000Z',
): StorageSnapshot {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt,
    items,
  };
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('snapshot service', () => {
  it('exports a normalized snapshot stamped from the clock', async () => {
    const { storage } = trackStorage();
    const later = item(ID_B, { updatedAt: '2026-12-01T09:30:00.000Z' });
    const earlier = item(ID_A, { updatedAt: '2026-12-01T09:00:00.000Z' });
    await storage.items.write(async (writer) => {
      await writer.put(later);
      await writer.put(earlier);
    });
    const service = createSnapshotService(storage);

    const exported = await service.exportLocal();
    const again = await service.exportLocal();

    expect(exported).toEqual({
      version: STORAGE_SNAPSHOT_VERSION,
      exportedAt: '2026-12-01T10:00:00.000Z',
      items: [earlier, later],
    });
    expect(again.exportedAt).toBe('2026-12-01T10:00:00.001Z');
  });

  it('rejects malformed and wrong-version snapshots and strips unknown fields', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const valid = makeSnapshot([item(ID_A)]);

    expect(service.validate(valid)).toEqual(valid);
    expect(() => service.validate({})).toThrow(InvalidSnapshotError);
    expect(() =>
      service.validate({ ...valid, version: STORAGE_SNAPSHOT_VERSION + 1 }),
    ).toThrow(InvalidSnapshotError);
    expect(() =>
      service.validate({
        ...valid,
        items: [{ ...item(ID_A), updatedAt: 'yesterday' }],
      }),
    ).toThrow(InvalidSnapshotError);

    const parsed = service.validate({
      ...valid,
      ignoredTopLevel: true,
      items: [{ ...item(ID_A), ignoredItem: true }],
    });

    expect(parsed).toEqual(valid);
    expect(parsed).not.toHaveProperty('ignoredTopLevel');
    expect(parsed.items[0]).not.toHaveProperty('ignoredItem');
  });

  it('normalizes ordering and dedupes by newest, tombstone, then canonical JSON', () => {
    const older = item(ID_A, {
      name: 'Older',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const newer = item(ID_A, {
      name: 'Newer',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const other = item(ID_B);
    const live = item(ID_C, { name: 'Live' });
    const deleted = item(ID_C, {
      name: 'Deleted',
      deletedAt: '2026-12-01T09:00:00.000Z',
    });

    expect(
      normalizeSnapshot(makeSnapshot([other, older, newer])).items,
    ).toEqual([newer, other]);
    expect(normalizeSnapshot(makeSnapshot([live, deleted])).items).toEqual([
      deleted,
    ]);
    expect(normalizeSnapshot(makeSnapshot([deleted, live])).items).toEqual([
      deleted,
    ]);

    const alpha = item(ID_B, { name: 'Alpha' });
    const zeta = item(ID_B, { name: 'Zeta' });

    expect(normalizeSnapshot(makeSnapshot([alpha, zeta])).items).toEqual([
      zeta,
    ]);
    expect(normalizeSnapshot(makeSnapshot([zeta, alpha])).items).toEqual([
      zeta,
    ]);
  });

  it('compares snapshots ignoring order, exportedAt, and unknown fields', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const left = makeSnapshot(
      [item(ID_A), item(ID_B)],
      '2026-12-01T09:00:00.000Z',
    );
    const right = makeSnapshot(
      [item(ID_B), item(ID_A)],
      '2030-01-01T00:00:00.000Z',
    );

    expect(snapshotsEqual(left, right)).toBe(true);
    expect(service.equal(left, right)).toBe(true);
    expect(
      snapshotsEqual(left, {
        ...left,
        ignoredSecret: 'secret',
      } as StorageSnapshot),
    ).toBe(true);
    expect(
      snapshotsEqual(left, {
        ...left,
        version: STORAGE_SNAPSHOT_VERSION + 1,
      } as StorageSnapshot),
    ).toBe(false);
    expect(
      snapshotsEqual(
        left,
        makeSnapshot([item(ID_A, { name: 'Changed' }), item(ID_B)]),
      ),
    ).toBe(false);
    expect(
      snapshotsEqual(
        left,
        makeSnapshot([
          item(ID_A, { deletedAt: '2026-12-01T09:00:00.000Z' }),
          item(ID_B),
        ]),
      ),
    ).toBe(false);
  });

  it('reconciles unions by id with newest, tombstone, and deterministic tiebreaks', () => {
    const localOlder = item(ID_A, {
      name: 'Local older',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const incomingNewer = item(ID_A, {
      name: 'Incoming newer',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    const localOnly = item(ID_B, { name: 'Local only' });
    const incomingOnly = item(ID_C, { name: 'Incoming only' });

    expect(
      reconcileSnapshots(
        makeSnapshot([localOlder, localOnly]),
        makeSnapshot([incomingNewer, incomingOnly]),
      ).items,
    ).toEqual([incomingNewer, localOnly, incomingOnly]);

    const live = item(ID_A, { name: 'Live' });
    const deleted = item(ID_A, {
      name: 'Deleted',
      deletedAt: '2026-12-01T09:00:00.000Z',
    });

    expect(
      reconcileSnapshots(makeSnapshot([live]), makeSnapshot([deleted])).items,
    ).toEqual([deleted]);
    expect(
      reconcileSnapshots(makeSnapshot([deleted]), makeSnapshot([live])).items,
    ).toEqual([deleted]);

    const alpha = item(ID_A, { name: 'Alpha' });
    const zeta = item(ID_A, { name: 'Zeta' });

    expect(
      reconcileSnapshots(makeSnapshot([alpha]), makeSnapshot([zeta])).items,
    ).toEqual([zeta]);
    expect(
      reconcileSnapshots(makeSnapshot([zeta]), makeSnapshot([alpha])).items,
    ).toEqual([zeta]);

    const localLive = item(ID_B, {
      name: 'Local live',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    const incomingTombstone = item(ID_B, {
      name: 'Incoming deleted',
      updatedAt: '2026-12-01T11:00:00.000Z',
      deletedAt: '2026-12-01T11:00:00.000Z',
    });

    expect(
      reconcileSnapshots(
        makeSnapshot([localLive]),
        makeSnapshot([incomingTombstone]),
      ).items,
    ).toEqual([incomingTombstone]);

    const localLiveNewer = item(ID_B, {
      name: 'Local live newer',
      updatedAt: '2026-12-01T11:00:00.000Z',
    });
    const incomingTombstoneOlder = item(ID_B, {
      name: 'Incoming tombstone older',
      updatedAt: '2026-12-01T10:00:00.000Z',
      deletedAt: '2026-12-01T10:00:00.000Z',
    });

    expect(
      reconcileSnapshots(
        makeSnapshot([localLiveNewer]),
        makeSnapshot([incomingTombstoneOlder]),
      ).items,
    ).toEqual([localLiveNewer]);
    expect(
      reconcileSnapshots(
        makeSnapshot([incomingTombstoneOlder]),
        makeSnapshot([localLiveNewer]),
      ).items,
    ).toEqual([localLiveNewer]);
  });

  it('reconciles exportedAt to the later timestamp deterministically', () => {
    const earlier = makeSnapshot([item(ID_A)], '2026-12-01T09:30:00.000Z');
    const later = makeSnapshot([item(ID_B)], '2026-12-01T10:30:00.000Z');

    expect(reconcileSnapshots(earlier, later).exportedAt).toBe(
      later.exportedAt,
    );
    expect(reconcileSnapshots(later, earlier).exportedAt).toBe(
      later.exportedAt,
    );
  });

  it('applies key policy by transport capability without mutating', () => {
    const { storage } = trackStorage();
    const service = createSnapshotService(storage);
    const base = makeSnapshot([item(ID_A)]);
    const withSecrets = {
      ...base,
      apiKey: 'top-secret',
      items: [{ ...base.items[0]!, apiKey: 'item-secret' }],
    } as unknown as StorageSnapshot;

    expect(
      service.keyPolicy.forTransport(withSecrets, { carriesSecrets: true }),
    ).toBe(withSecrets);

    const stripped = service.keyPolicy.forTransport(withSecrets, {
      carriesSecrets: false,
    });

    expect(stripped).not.toBe(withSecrets);
    expect(stripped).toEqual(base);
    expect(stripped).not.toHaveProperty('apiKey');
    expect(stripped.items[0]).not.toHaveProperty('apiKey');
    expect(withSecrets).toHaveProperty('apiKey', 'top-secret');
    expect(withSecrets.items[0]).toHaveProperty('apiKey', 'item-secret');

    expect(() =>
      service.keyPolicy.forTransport(
        { ...base, version: STORAGE_SNAPSHOT_VERSION + 1 } as StorageSnapshot,
        { carriesSecrets: false },
      ),
    ).toThrow(InvalidSnapshotError);
  });

  it('stages a replace preview with counts, local counts, changes, and warnings', async () => {
    const { storage, events } = trackStorage();
    const localA = item(ID_A, { name: 'A local' });
    const localB = item(ID_B, { name: 'B local' });
    const shared = item(ID_C, { name: 'Shared' });
    await storage.items.write(async (writer) => {
      await writer.put(localA);
      await writer.put(localB);
      await writer.put(shared);
    });
    events.length = 0;
    const service = createSnapshotService(storage);
    const incomingA = item(ID_A, {
      name: 'A incoming',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    const added = item(ID_D, { name: 'Added' });
    const tombstone = item(ID_E, {
      name: 'Tombstone',
      deletedAt: '2026-12-01T10:00:00.000Z',
    });

    const staged = await service.stage(
      makeSnapshot([tombstone, shared, added, incomingA]),
    );

    expect(staged.snapshot).toEqual(
      makeSnapshot([incomingA, shared, added, tombstone]),
    );
    expect(staged.counts).toEqual({ items: 4, active: 3, archived: 1 });
    expect(staged.localCounts).toEqual({ items: 3, active: 3, archived: 0 });
    expect(staged.changes).toEqual({
      added: 2,
      updated: 1,
      unchanged: 1,
      removed: 1,
      tombstones: 1,
    });
    expect(staged.warnings).toEqual([]);
    expect(await storage.snapshot.readAll()).toEqual({
      items: [localA, localB, shared],
    });
    expect(events).toEqual([]);

    const empty = await service.stage(makeSnapshot([]));

    expect(empty.snapshot).toEqual(makeSnapshot([]));
    expect(empty.counts).toEqual({ items: 0, active: 0, archived: 0 });
    expect(empty.localCounts).toEqual({ items: 3, active: 3, archived: 0 });
    expect(empty.changes).toEqual({
      added: 0,
      updated: 0,
      unchanged: 0,
      removed: 3,
      tombstones: 0,
    });
    expect(empty.warnings).toEqual([EMPTY_SNAPSHOT_WARNING]);

    const tombstonesOnly = await service.stage(makeSnapshot([tombstone]));

    expect(tombstonesOnly.warnings).toEqual([NO_ACTIVE_ITEMS_WARNING]);

    await expect(service.stage({})).rejects.toBeInstanceOf(
      InvalidSnapshotError,
    );
  });

  it('applies a normalized snapshot with remote origin and emits once after commit', async () => {
    const { storage, events } = trackStorage();
    await storage.items.write((writer) =>
      writer.put(item(ID_A, { name: 'Local' })),
    );
    events.length = 0;
    const service = createSnapshotService(storage);
    const liveNew = item(ID_B, {
      name: 'Incoming newest',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    const liveOld = item(ID_B, {
      name: 'Incoming older',
      updatedAt: '2026-12-01T09:45:00.000Z',
    });
    const deleted = item(ID_C, {
      name: 'Deleted incoming',
      updatedAt: '2026-12-01T10:00:00.000Z',
      deletedAt: '2026-12-01T10:00:00.000Z',
    });
    const applied: SnapshotAppliedEvent[] = [];
    let observedWhileListening: ItemRecord[] = [];
    const unsubscribe = service.subscribe(async (event) => {
      observedWhileListening = (await storage.snapshot.readAll()).items;
      applied.push(event);
    });

    const outcome = await service.apply(
      makeSnapshot([deleted, liveOld, liveNew]),
    );

    expect(outcome).toEqual({
      counts: { items: 2, active: 1, archived: 1 },
    });
    expect(events).toEqual([{ stores: ['items'], origin: 'remote' }]);
    expect(applied).toHaveLength(1);
    expect(applied[0]).toMatchObject({
      snapshot: {
        version: STORAGE_SNAPSHOT_VERSION,
        exportedAt: '2026-12-01T09:30:00.000Z',
        items: [liveNew, deleted],
      },
      outcome: { counts: { items: 2, active: 1, archived: 1 } },
    });
    expect(observedWhileListening).toEqual([liveNew, deleted]);
    expect(await storage.snapshot.readAll()).toEqual({
      items: [liveNew, deleted],
    });

    unsubscribe();
    await service.apply(makeSnapshot([item(ID_D, { name: 'Second' })]));

    expect(applied).toHaveLength(1);
    expect(events).toEqual([
      { stores: ['items'], origin: 'remote' },
      { stores: ['items'], origin: 'remote' },
    ]);
  });

  it('isolates listener failures so apply resolves, commits, and runs later listeners', async () => {
    const { storage, events } = trackStorage();
    const service = createSnapshotService(storage);
    const throwing = vi.fn(() => {
      throw new Error('subscriber failed');
    });
    const sibling = vi.fn();
    service.subscribe(throwing);
    service.subscribe(sibling);
    const incoming = makeSnapshot([item(ID_A, { name: 'Incoming' })]);

    await expect(service.apply(incoming)).resolves.toEqual({
      counts: { items: 1, active: 1, archived: 0 },
    });

    expect(throwing).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledWith({
      snapshot: incoming,
      outcome: { counts: { items: 1, active: 1, archived: 0 } },
    });
    expect(events).toEqual([{ stores: ['items'], origin: 'remote' }]);
    expect(await storage.snapshot.readAll()).toEqual({ items: incoming.items });
  });

  it('rejects future-dated record timestamps and preserves local data', async () => {
    const { storage, events } = trackStorage();
    const existing = item(ID_A, { name: 'Existing' });
    await storage.items.write((writer) => writer.put(existing));
    events.length = 0;
    const service = createSnapshotService(storage);
    const applied: SnapshotAppliedEvent[] = [];
    service.subscribe((event) => {
      applied.push(event);
    });

    const futureCases = [
      item(ID_B, { updatedAt: '2030-01-01T00:00:00.000Z' }),
      item(ID_C, { createdAt: '2030-01-01T00:00:00.000Z' }),
      item(ID_D, {
        updatedAt: '2026-12-01T09:00:00.000Z',
        deletedAt: '2030-01-01T00:00:00.000Z',
      }),
    ];

    for (const futureItem of futureCases) {
      const candidate = makeSnapshot([futureItem]);
      expect(() => service.validate(candidate)).toThrow(FUTURE_SNAPSHOT_ERROR);
      expect(() => service.normalize(candidate)).toThrow(FUTURE_SNAPSHOT_ERROR);
      await expect(service.stage(candidate)).rejects.toThrow(
        FUTURE_SNAPSHOT_ERROR,
      );
      await expect(service.apply(candidate)).rejects.toBeInstanceOf(
        InvalidSnapshotError,
      );
    }

    expect(await storage.snapshot.readAll()).toEqual({ items: [existing] });
    expect(events).toEqual([]);
    expect(applied).toEqual([]);

    const futureItem = futureCases[0]!;
    const candidate = makeSnapshot([futureItem]);
    expect(validateSnapshot(candidate).items).toEqual([futureItem]);
    expect(() =>
      validateSnapshot(candidate, {
        now: new Date('2026-12-01T10:00:00.000Z'),
      }),
    ).toThrow(FUTURE_SNAPSHOT_ERROR);

    const futureExportedAt = makeSnapshot(
      [item(ID_E)],
      '2030-01-01T00:00:00.000Z',
    );
    await expect(service.stage(futureExportedAt)).resolves.toMatchObject({
      counts: { items: 1 },
    });
  });

  it('re-imports a just-exported local snapshot within the same clock tick', async () => {
    const { storage } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Fresh' });
    const updated = await items.update(created.id, { name: 'Fresh updated' });
    const service = createSnapshotService(storage);
    const exported = await service.exportLocal();

    expect(exported.items).toEqual([updated]);
    expect(service.validate(exported)).toEqual(exported);
    await expect(service.stage(exported)).resolves.toMatchObject({
      counts: { items: 1, active: 1, archived: 0 },
      warnings: [],
    });
    await expect(service.apply(exported)).resolves.toEqual({
      counts: { items: 1, active: 1, archived: 0 },
    });
    expect(await storage.snapshot.readAll()).toEqual({ items: [updated] });

    expect(Date.parse(storage.clock.nextTimestamp())).toBeGreaterThan(
      Date.parse(updated.updatedAt),
    );
  });

  it('preserves local data and emits no event when apply is invalid or unwritable', async () => {
    const { storage, events } = trackStorage();
    const existing = item(ID_A, { name: 'Existing' });
    await storage.items.write((writer) => writer.put(existing));
    events.length = 0;
    const service = createSnapshotService(storage);
    const applied: SnapshotAppliedEvent[] = [];
    service.subscribe((event) => {
      applied.push(event);
    });

    await expect(service.apply({ version: 99 })).rejects.toBeInstanceOf(
      InvalidSnapshotError,
    );
    expect(await storage.snapshot.readAll()).toEqual({ items: [existing] });
    expect(events).toEqual([]);
    expect(applied).toEqual([]);

    const replaceSpy = vi
      .spyOn(storage.snapshot, 'replaceAll')
      .mockRejectedValueOnce(new Error('write failed'));

    await expect(
      service.apply(makeSnapshot([item(ID_B, { name: 'Incoming' })])),
    ).rejects.toThrow('write failed');
    replaceSpy.mockRestore();

    expect(await storage.snapshot.readAll()).toEqual({ items: [existing] });
    expect(events).toEqual([]);
    expect(applied).toEqual([]);
  });
});
