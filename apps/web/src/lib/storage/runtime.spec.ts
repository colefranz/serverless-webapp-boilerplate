import 'fake-indexeddb/auto';
import { STORAGE_SNAPSHOT_VERSION } from '@branz/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Storage } from '../../core/storage';
import { createAppDatabase } from '../../core/storage/indexed-db/database';
import { createStorageFromDatabase } from '../../core/storage/indexed-db/storage';
import {
  StorageUnavailableError,
  createRuntime,
  ensureStorageReady,
  getBrowserStorage,
} from './runtime';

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
  const name = `local-first-boilerplate-runtime-test-${crypto.randomUUID()}`;
  const database = createAppDatabase({ databaseName: name });
  const storage = createStorageFromDatabase(database);
  cleanups.push(async () => {
    database.close();
    await destroyDatabase(name);
  });
  return storage;
}

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

describe('storage runtime', () => {
  it('throws StorageUnavailableError when indexedDB is undefined or null', () => {
    vi.stubGlobal('indexedDB', undefined);
    expect(() => getBrowserStorage()).toThrow(StorageUnavailableError);
    expect(() => createRuntime()).toThrow(StorageUnavailableError);

    vi.stubGlobal('indexedDB', null);
    expect(() => getBrowserStorage()).toThrow(StorageUnavailableError);
  });

  it('returns a stable browser runtime singleton', () => {
    const first = getBrowserStorage();
    const second = getBrowserStorage();

    expect(second).toBe(first);
    expect(second.storage).toBe(first.storage);
    expect(second.items).toBe(first.items);
    expect(second.snapshot).toBe(first.snapshot);
  });

  it('wires the items and snapshot services to the injected storage factory result', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);

    const created = await runtime.items.create({ name: 'Runtime item' });
    const exported = await runtime.snapshot.exportLocal();

    expect(runtime.storage).toBe(storage);
    expect(
      await runtime.storage.items.read((reader) => reader.get(created.id)),
    ).toEqual(created);
    expect(exported.version).toBe(STORAGE_SNAPSHOT_VERSION);
    expect(exported.items).toEqual([created]);
    expect(exported.exportedAt).toEqual(expect.any(String));
  });

  it('resolves ensureStorageReady after a successful storage probe', async () => {
    const runtime = createRuntime(() => trackStorage());

    await expect(ensureStorageReady(runtime)).resolves.toBeUndefined();
  });

  it('wraps storage probe read failures in StorageUnavailableError', async () => {
    const storage = trackStorage();
    const runtime = createRuntime(() => storage);
    vi.spyOn(storage.items, 'read').mockRejectedValue(
      new Error('IndexedDB open failed'),
    );

    await expect(ensureStorageReady(runtime)).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
  });

  it('rejects ensureStorageReady when indexedDB is unavailable', async () => {
    const runtime = createRuntime(() => trackStorage());
    vi.stubGlobal('indexedDB', undefined);

    await expect(ensureStorageReady(runtime)).rejects.toBeInstanceOf(
      StorageUnavailableError,
    );
  });
});
