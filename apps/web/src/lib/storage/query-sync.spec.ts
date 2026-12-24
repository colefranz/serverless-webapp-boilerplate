import 'fake-indexeddb/auto';
import { QueryClient } from '@tanstack/react-query';
import { STORAGE_SNAPSHOT_VERSION, type ItemRecord } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSnapshotService } from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { createAppDatabase } from '../../core/storage/indexed-db/database';
import { createStorageFromDatabase } from '../../core/storage/indexed-db/storage';
import { V1_ITEMS_FIXTURE } from '../../core/storage/indexed-db/v1-fixture';
import {
  invalidatesItemsOnSnapshotApplied,
  invalidatesItemsOnWrite,
} from './query-sync';

const cleanups: Array<() => Promise<void>> = [];

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function trackStorage(): Storage {
  const name = `local-first-boilerplate-query-sync-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({ databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  return storage;
}

function trackQueryClient() {
  const queryClient = new QueryClient();
  cleanups.push(async () => {
    queryClient.clear();
  });
  return {
    queryClient,
    invalidate: vi.spyOn(queryClient, 'invalidateQueries'),
  };
}

function snapshotOf(items: ItemRecord[]) {
  return {
    version: STORAGE_SNAPSHOT_VERSION,
    exportedAt: '2026-12-12T09:00:00.000Z',
    items,
  };
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('invalidatesItemsOnWrite', () => {
  it('invalidates the items query on local item writes', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesItemsOnWrite(storage, queryClient);

    await storage.items.write((writer) => writer.put(V1_ITEMS_FIXTURE[0]!));

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['items'] });
  });

  it('invalidates on local snapshot replacement but ignores remote replacements', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesItemsOnWrite(storage, queryClient);

    await storage.snapshot.replaceAll(
      { items: [V1_ITEMS_FIXTURE[0]!] },
      { origin: 'remote' },
    );
    expect(invalidate).not.toHaveBeenCalled();

    await storage.snapshot.replaceAll({ items: [V1_ITEMS_FIXTURE[1]!] });
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['items'] });
  });

  it('stops invalidating after unsubscribe', async () => {
    const storage = trackStorage();
    const { queryClient, invalidate } = trackQueryClient();
    const unsubscribe = invalidatesItemsOnWrite(storage, queryClient);

    unsubscribe();
    await storage.items.write((writer) => writer.put(V1_ITEMS_FIXTURE[0]!));

    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('invalidatesItemsOnSnapshotApplied', () => {
  it('invalidates once when a snapshot is applied and ignores local writes', async () => {
    const storage = trackStorage();
    const service = createSnapshotService(storage);
    const { queryClient, invalidate } = trackQueryClient();
    invalidatesItemsOnWrite(storage, queryClient);
    invalidatesItemsOnSnapshotApplied(service, queryClient);

    await storage.items.write((writer) => writer.put(V1_ITEMS_FIXTURE[0]!));
    expect(invalidate).toHaveBeenCalledTimes(1);

    invalidate.mockClear();
    await service.apply(snapshotOf([V1_ITEMS_FIXTURE[1]!]));

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['items'] });
  });

  it('stops invalidating after unsubscribe', async () => {
    const storage = trackStorage();
    const service = createSnapshotService(storage);
    const { queryClient, invalidate } = trackQueryClient();
    const unsubscribe = invalidatesItemsOnSnapshotApplied(service, queryClient);

    unsubscribe();
    await service.apply(snapshotOf([V1_ITEMS_FIXTURE[0]!]));

    expect(invalidate).not.toHaveBeenCalled();
  });
});
