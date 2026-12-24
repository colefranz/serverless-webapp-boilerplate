import 'fake-indexeddb/auto';
import type { ItemRecord } from '@branz/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import type { Storage, StorageWriteEvent } from '../storage';
import {
  createAppDatabase,
  type AppDatabaseOptions,
} from '../storage/indexed-db/database';
import { createStorageFromDatabase } from '../storage/indexed-db/storage';
import { ItemsError, createItemsService, type ItemsErrorCode } from './items';

const MISSING_ID = '00000000-0000-4000-8000-000000000099';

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
  const name = `local-first-boilerplate-items-test-${crypto.randomUUID()}`;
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

async function expectItemsError(
  promise: Promise<unknown>,
  code: ItemsErrorCode,
): Promise<void> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ItemsError);
  expect((error as ItemsError).code).toBe(code);
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('items service', () => {
  it('creates a trimmed item with defaults, timestamps, and one write event', async () => {
    const { storage, events } = trackStorage();
    const items = createItemsService(storage);

    const created = await items.create({ name: '  Buy milk  ' });

    expect(created).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Buy milk',
      notes: '',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
      deletedAt: null,
    });
    expect(await items.get(created.id)).toEqual(created);
    expect(events).toEqual([{ stores: ['items'], origin: 'local' }]);
  });

  it('lists by updated order and excludes tombstones from listActive', async () => {
    const { storage } = trackStorage();
    const items = createItemsService(storage);
    const first = await items.create({ name: 'First' });
    const second = await items.create({ name: 'Second' });
    const deleted = await items.softDelete(second.id);
    const updatedFirst = await items.update(first.id, { name: 'First edited' });

    expect(await items.list()).toEqual([updatedFirst, deleted]);
    expect(await items.listActive()).toEqual([updatedFirst]);
    expect(await items.get(deleted.id)).toEqual(deleted);
  });

  it('orders newest first with a deterministic id tie-break', async () => {
    const { storage } = trackStorage();
    const items = createItemsService(storage);
    const base = {
      notes: '',
      createdAt: '2026-12-01T10:00:00.000Z',
      deletedAt: null,
    };
    const higherId: ItemRecord = {
      ...base,
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Higher id',
      updatedAt: '2026-12-01T10:00:00.000Z',
    };
    const lowerId: ItemRecord = {
      ...base,
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Lower id',
      updatedAt: '2026-12-01T10:00:00.000Z',
    };
    const newest: ItemRecord = {
      ...base,
      id: '00000000-0000-4000-8000-000000000003',
      name: 'Newest',
      updatedAt: '2026-12-01T11:00:00.000Z',
    };
    await storage.items.write(async (writer) => {
      await writer.put(higherId);
      await writer.put(lowerId);
      await writer.put(newest);
    });

    expect(await items.list()).toEqual([newest, lowerId, higherId]);
    expect(await items.listActive()).toEqual([newest, lowerId, higherId]);
  });

  it('updates an active item preserving createdAt and bumping updatedAt', async () => {
    const { storage } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Old', notes: 'old notes' });

    const updated = await items.update(created.id, {
      name: ' New ',
      notes: 'new notes',
    });

    expect(updated).toEqual({
      ...created,
      name: 'New',
      notes: 'new notes',
      updatedAt: '2026-12-01T10:00:00.001Z',
    });
  });

  it('rejects updates of missing and deleted items without writing', async () => {
    const { storage, events } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Item' });
    await items.softDelete(created.id);
    events.length = 0;

    await expectItemsError(
      items.update(MISSING_ID, { name: 'x' }),
      'not_found',
    );
    await expectItemsError(items.update(created.id, { name: 'x' }), 'deleted');
    expect(events).toEqual([]);
    expect(await items.get(created.id)).toMatchObject({
      name: 'Item',
      deletedAt: '2026-12-01T10:00:00.001Z',
    });
  });

  it('soft deletes an active item setting deletedAt to updatedAt', async () => {
    const { storage } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Item' });

    const deleted = await items.softDelete(created.id);

    expect(deleted.createdAt).toBe(created.createdAt);
    expect(deleted.updatedAt).toBe('2026-12-01T10:00:00.001Z');
    expect(deleted.deletedAt).toBe(deleted.updatedAt);
    expect(await items.listActive()).toEqual([]);
  });

  it('rejects soft deleting missing and already deleted items', async () => {
    const { storage, events } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Item' });
    await items.softDelete(created.id);
    events.length = 0;

    await expectItemsError(items.softDelete(MISSING_ID), 'not_found');
    await expectItemsError(items.softDelete(created.id), 'deleted');
    expect(events).toEqual([]);
  });

  it('restores a tombstone clearing deletedAt and bumping updatedAt', async () => {
    const { storage } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Item' });
    await items.softDelete(created.id);

    const restored = await items.restore(created.id);

    expect(restored).toEqual({
      ...created,
      updatedAt: '2026-12-01T10:00:00.002Z',
      deletedAt: null,
    });
    expect(await items.listActive()).toEqual([restored]);
  });

  it('rejects restoring active and missing items without writing', async () => {
    const { storage, events } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Item' });
    events.length = 0;

    await expectItemsError(items.restore(created.id), 'not_deleted');
    await expectItemsError(items.restore(MISSING_ID), 'not_found');
    expect(events).toEqual([]);
    expect(await items.get(created.id)).toEqual(created);
  });

  it('rejects invalid drafts without writing', async () => {
    const { storage, events } = trackStorage();
    const items = createItemsService(storage);

    await expectItemsError(items.create({ name: '   ' }), 'invalid');
    expect(events).toEqual([]);
    expect(await items.list()).toEqual([]);

    const created = await items.create({ name: 'Valid' });
    events.length = 0;
    await expectItemsError(
      items.update(created.id, { name: 'x'.repeat(201) }),
      'invalid',
    );
    expect(events).toEqual([]);
    expect(await items.get(created.id)).toEqual(created);
  });

  it('stamps each mutation with a monotonically later timestamp', async () => {
    const { storage } = trackStorage();
    const items = createItemsService(storage);
    const created = await items.create({ name: 'Item' });
    const updated = await items.update(created.id, { name: 'Renamed' });
    const deleted = await items.softDelete(created.id);
    const restored = await items.restore(created.id);
    const stamps = [
      created.updatedAt,
      updated.updatedAt,
      deleted.updatedAt,
      restored.updatedAt,
    ];

    expect([...stamps].sort()).toEqual(stamps);
    expect(new Set(stamps).size).toBe(stamps.length);
  });
});
