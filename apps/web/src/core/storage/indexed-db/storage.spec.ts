import 'fake-indexeddb/auto';
import type { ItemRecord } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Storage, StorageWriteEvent } from '../ports';
import {
  DATABASE_NAME,
  createAppDatabase,
  type AppDatabaseOptions,
} from './database';
import { createIndexedDbStorage, createStorageFromDatabase } from './storage';
import { V1_ITEMS_FIXTURE } from './v1-fixture';

const cleanups: Array<() => Promise<void>> = [];

function databaseName(): string {
  return `local-first-boilerplate-storage-test-${crypto.randomUUID()}`;
}

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function trackStorageWithDatabase(options: AppDatabaseOptions = {}) {
  const name = databaseName();
  const database = createAppDatabase({ ...options, databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  return { database, storage };
}

function trackStorage(options: AppDatabaseOptions = {}): Storage {
  return trackStorageWithDatabase(options).storage;
}

function collectWrites(storage: Storage): StorageWriteEvent[] {
  const events: StorageWriteEvent[] = [];
  storage.onWrite((event) => events.push(event));
  return events;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

function sorted<T extends { id: string }>(records: readonly T[]): T[] {
  return [...records].sort((left, right) => left.id.localeCompare(right.id));
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('indexed-db storage', () => {
  it('round-trips items through put, get, and list', async () => {
    const storage = trackStorage();
    const [active, deleted] = V1_ITEMS_FIXTURE;

    await storage.items.write(async (writer) => {
      await writer.put(active!);
      await writer.put(deleted!);
    });

    const result = await storage.items.read(async (reader) => ({
      all: await reader.list(),
      byId: await reader.get(active!.id),
      missing: await reader.get('00000000-0000-4000-8000-000000000000'),
    }));

    expect(sorted(result.all)).toEqual(sorted(V1_ITEMS_FIXTURE));
    expect(result.byId).toEqual(active);
    expect(result.missing).toBeNull();
  });

  it('lists items ordered by the by_updated index', async () => {
    const storage = trackStorage();
    const [active, deleted] = V1_ITEMS_FIXTURE;

    await storage.items.write(async (writer) => {
      await writer.put(deleted!);
      await writer.put(active!);
    });

    const listed = await storage.items.read((reader) => reader.list());
    expect(listed).toEqual([active, deleted]);
  });

  it('rejects malformed puts without writing or notifying', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);
    const malformed = {
      ...V1_ITEMS_FIXTURE[0],
      createdAt: 'yesterday',
    } as unknown as ItemRecord;

    await expect(
      storage.items.write((writer) => writer.put(malformed)),
    ).rejects.toThrow();

    expect(await storage.items.read((reader) => reader.list())).toEqual([]);
    expect(events).toEqual([]);
  });

  it('rejects malformed snapshots without replacing stored items or notifying', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);
    await storage.items.write((writer) => writer.put(V1_ITEMS_FIXTURE[0]!));
    const malformed = {
      ...V1_ITEMS_FIXTURE[1],
      updatedAt: 'not-a-date',
    } as unknown as ItemRecord;

    await expect(
      storage.snapshot.replaceAll({ items: [malformed] }),
    ).rejects.toThrow();

    expect(await storage.snapshot.readAll()).toEqual({
      items: [V1_ITEMS_FIXTURE[0]],
    });
    expect(events).toEqual([{ stores: ['items'], origin: 'local' }]);
  });

  it('rolls back failed item writes atomically without notifying', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await expect(
      storage.items.write(async (writer) => {
        await writer.put(V1_ITEMS_FIXTURE[0]!);
        await writer.put(V1_ITEMS_FIXTURE[1]!);
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    expect(await storage.items.read((reader) => reader.list())).toEqual([]);
    expect(events).toEqual([]);
  });

  it('notifies once per committed write and never for reads or rollbacks', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await storage.items.write(async (writer) => {
      await writer.put(V1_ITEMS_FIXTURE[0]!);
      await writer.put(V1_ITEMS_FIXTURE[1]!);
    });
    expect(events).toEqual([{ stores: ['items'], origin: 'local' }]);

    await storage.items.read((reader) => reader.list());
    await storage.snapshot.readAll();
    await storage.items
      .write(async (writer) => {
        await writer.put({
          ...V1_ITEMS_FIXTURE[0]!,
          id: '44444444-4444-4444-8444-444444444444',
        });
        throw new Error('rollback');
      })
      .catch(() => undefined);

    expect(events).toEqual([{ stores: ['items'], origin: 'local' }]);
  });

  it('exposes an injected monotonic clock reflected in records', async () => {
    const fixed = new Date('2026-12-01T10:00:00.000Z');
    const fixedId = '33333333-3333-4333-8333-333333333333';
    const storage = trackStorage({
      now: () => fixed,
      createId: () => fixedId,
    });
    const item: ItemRecord = {
      id: storage.clock.createId(),
      name: 'Clock item',
      notes: '',
      createdAt: storage.clock.nextTimestamp(),
      updatedAt: storage.clock.nextTimestamp(),
      deletedAt: null,
    };

    await storage.items.write((writer) => writer.put(item));

    expect(storage.clock.now()).toEqual(fixed);
    expect(item.createdAt).toBe('2026-12-01T10:00:00.000Z');
    expect(item.updatedAt).toBe('2026-12-01T10:00:00.001Z');
    expect(await storage.items.read((reader) => reader.get(fixedId))).toEqual(
      item,
    );
  });

  it('replaces snapshot contents removing stale records and preserving tombstones', async () => {
    const storage = trackStorage();
    const [active, deleted] = V1_ITEMS_FIXTURE;
    const stale: ItemRecord = {
      ...active!,
      id: '55555555-5555-4555-8555-555555555555',
      name: 'Stale item',
      updatedAt: '2026-01-04T00:00:00.000Z',
    };

    await storage.items.write(async (writer) => {
      await writer.put(active!);
      await writer.put(stale);
    });
    await storage.snapshot.replaceAll({ items: [deleted!] });

    expect(await storage.snapshot.readAll()).toEqual({ items: [deleted!] });
    expect(
      await storage.items.read(async (reader) => ({
        active: await reader.get(active!.id),
        stale: await reader.get(stale.id),
        deleted: await reader.get(deleted!.id),
      })),
    ).toEqual({ active: null, stale: null, deleted });
  });

  it('notifies snapshot replacements with local default and remote origins', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);

    await storage.snapshot.replaceAll({ items: [V1_ITEMS_FIXTURE[0]!] });
    await storage.snapshot.replaceAll(
      { items: [V1_ITEMS_FIXTURE[1]!] },
      { origin: 'remote' },
    );

    expect(events).toEqual([
      { stores: ['items'], origin: 'local' },
      { stores: ['items'], origin: 'remote' },
    ]);
  });

  it('preserves the prior snapshot and emits no event when replacement fails', async () => {
    const storage = trackStorage();
    const events = collectWrites(storage);
    const [active, deleted] = V1_ITEMS_FIXTURE;
    await storage.snapshot.replaceAll({ items: [active!] });
    expect(events).toEqual([{ stores: ['items'], origin: 'local' }]);

    const originalPut = IDBObjectStore.prototype.put;
    let putCalls = 0;
    const putSpy = vi
      .spyOn(IDBObjectStore.prototype, 'put')
      .mockImplementation(function (
        this: IDBObjectStore,
        value: unknown,
        key?: IDBValidKey,
      ) {
        putCalls += 1;
        const request = originalPut.call(this, value, key);
        if (putCalls === 2) {
          this.transaction.abort();
        }
        return request;
      });

    await expect(
      storage.snapshot.replaceAll({ items: [active!, deleted!] }),
    ).rejects.toThrow();

    expect(putSpy).toHaveBeenCalledTimes(2);
    putSpy.mockRestore();
    expect(await storage.snapshot.readAll()).toEqual({ items: [active!] });
    expect(events).toEqual([{ stores: ['items'], origin: 'local' }]);
  });

  it('emits both origins for overlapping remote replace and local write', async () => {
    const { database, storage } = trackStorageWithDatabase();
    const events = collectWrites(storage);
    const [active, deleted] = V1_ITEMS_FIXTURE;
    const entered = deferred();
    const release = deferred();
    const originalReplaceStores = database.replaceStores.bind(database);
    vi.spyOn(database, 'replaceStores').mockImplementation(
      async (stores, contents, options) => {
        entered.resolve();
        await release.promise;
        return originalReplaceStores(stores, contents, options);
      },
    );

    const replace = storage.snapshot.replaceAll(
      { items: [deleted!] },
      { origin: 'remote' },
    );
    await entered.promise;
    await storage.items.write((writer) => writer.put(active!));
    expect(events).toEqual([{ stores: ['items'], origin: 'local' }]);

    release.resolve();
    await replace;

    expect(events).toEqual([
      { stores: ['items'], origin: 'local' },
      { stores: ['items'], origin: 'remote' },
    ]);
  });

  it('isolates listener failures and supports unsubscribe', async () => {
    const storage = trackStorage();
    const throwing = vi.fn(() => {
      throw new Error('listener failure');
    });
    const sibling = vi.fn();
    const unsubscribeThrowing = storage.onWrite(throwing);
    const unsubscribeSibling = storage.onWrite(sibling);

    await expect(
      storage.items.write((writer) => writer.put(V1_ITEMS_FIXTURE[0]!)),
    ).resolves.toBeUndefined();

    expect(throwing).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledOnce();
    expect(await storage.items.read((reader) => reader.list())).toEqual([
      V1_ITEMS_FIXTURE[0],
    ]);

    unsubscribeThrowing();
    unsubscribeSibling();
    await storage.items.write((writer) => writer.put(V1_ITEMS_FIXTURE[1]!));
    expect(throwing).toHaveBeenCalledOnce();
    expect(sibling).toHaveBeenCalledOnce();
  });

  it('creates storage through createIndexedDbStorage with default options', async () => {
    cleanups.push(() => destroyDatabase(DATABASE_NAME));
    const storage = createIndexedDbStorage();
    const [active] = V1_ITEMS_FIXTURE;

    await storage.items.write((writer) => writer.put(active!));

    expect(
      await storage.items.read((reader) => reader.get(active!.id)),
    ).toEqual(active);
    await storage.snapshot.replaceAll({ items: [] });
    expect(await storage.snapshot.readAll()).toEqual({ items: [] });
  });
});
