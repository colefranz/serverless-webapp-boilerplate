import 'fake-indexeddb/auto';
import { itemRecordSchema } from '@branz/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DATABASE_NAME,
  DATABASE_VERSION,
  ITEMS_BY_UPDATED_INDEX,
  ITEMS_STORE,
  createAppDatabase,
  type AppDatabaseOptions,
} from './database';
import { V1_ITEMS_FIXTURE, V1_SCHEMA_FIXTURE } from './v1-fixture';

const databaseNames = new Set<string>();
const openDatabases: Array<ReturnType<typeof createAppDatabase>> = [];

function databaseName(): string {
  return `local-first-boilerplate-test-${crypto.randomUUID()}`;
}

function destroyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () =>
      reject(request.error ?? new Error(`Failed to delete ${name}`));
  });
}

function createTestDatabase(options: AppDatabaseOptions = {}) {
  const name = options.databaseName ?? databaseName();
  const database = createAppDatabase({ ...options, databaseName: name });
  databaseNames.add(name);
  openDatabases.push(database);
  return database;
}

afterEach(async () => {
  for (const database of openDatabases.splice(0)) {
    database.close();
  }
  for (const name of databaseNames) {
    await destroyDatabase(name);
  }
  databaseNames.clear();
});

function sorted<T extends { id: string }>(records: readonly T[]): T[] {
  return [...records].sort((left, right) => left.id.localeCompare(right.id));
}

function openDatabaseSchema(name: string): Promise<{
  version: number;
  stores: {
    name: string;
    keyPath: string | string[] | null;
    indexes: { name: string; keyPath: string | string[]; unique: boolean }[];
  }[];
}> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const stores = [...database.objectStoreNames].sort().map((storeName) => {
        const transaction = database.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const indexes = [...store.indexNames].sort().map((indexName) => {
          const index = store.index(indexName);
          return {
            name: indexName,
            keyPath: index.keyPath,
            unique: index.unique,
          };
        });
        return {
          name: storeName,
          keyPath: store.keyPath,
          indexes,
        };
      });
      const version = database.version;
      database.close();
      resolve({ version, stores });
    };
  });
}

describe('app database physical contract', () => {
  it('creates the pinned v1 schema with only the items store', async () => {
    expect(DATABASE_NAME).toBe(V1_SCHEMA_FIXTURE.databaseName);
    expect(DATABASE_VERSION).toBe(V1_SCHEMA_FIXTURE.version);
    expect([ITEMS_STORE]).toEqual(['items']);
    expect([ITEMS_BY_UPDATED_INDEX]).toEqual(['by_updated']);

    const name = databaseName();
    const database = createTestDatabase({ databaseName: name });
    await database.read(['items'], (stores) => stores.items.count());

    const schema = await openDatabaseSchema(name);
    expect(schema).toEqual({
      version: V1_SCHEMA_FIXTURE.version,
      stores: V1_SCHEMA_FIXTURE.stores,
    });
  });

  it('round-trips fixture records with tombstones and the by_updated index', async () => {
    for (const item of V1_ITEMS_FIXTURE) {
      expect(itemRecordSchema.parse(item)).toEqual(item);
    }

    const name = databaseName();
    const database = createTestDatabase({ databaseName: name });
    await database.write(['items'], async (stores) => {
      for (const item of V1_ITEMS_FIXTURE) {
        await stores.items.put(item);
      }
    });

    const reader = createTestDatabase({ databaseName: name });
    const result = await reader.read(['items'], async (stores) => ({
      all: await stores.items.getAll(),
      byId: await stores.items.get(V1_ITEMS_FIXTURE[0].id),
      byUpdated: await stores.items.getAllByIndex(ITEMS_BY_UPDATED_INDEX),
    }));

    expect(sorted(result.all)).toEqual(sorted(V1_ITEMS_FIXTURE));
    expect(result.byId).toEqual(V1_ITEMS_FIXTURE[0]);
    expect(result.byUpdated).toEqual(
      [...V1_ITEMS_FIXTURE].sort((left, right) =>
        left.updatedAt.localeCompare(right.updatedAt),
      ),
    );
    expect(result.all.some((item) => item.deletedAt !== null)).toBe(true);
  });

  it('rejects malformed records through the write codec', async () => {
    const database = createTestDatabase({ databaseName: databaseName() });
    const malformed = { ...V1_ITEMS_FIXTURE[0], createdAt: 'yesterday' };

    await expect(
      database.write(['items'], (stores) => stores.items.put(malformed)),
    ).rejects.toThrow();
    expect(
      await database.read(['items'], (stores) => stores.items.getAll()),
    ).toEqual([]);
  });

  it('exposes injected clock, monotonic timestamps, and injected ids', () => {
    const fixed = new Date('2026-12-01T10:00:00.000Z');
    const database = createTestDatabase({
      databaseName: databaseName(),
      now: () => fixed,
      createId: () => 'fixed-id',
    });

    expect(database.clock.now()).toEqual(fixed);
    expect(database.clock.nextTimestamp()).toBe('2026-12-01T10:00:00.000Z');
    expect(database.clock.nextTimestamp()).toBe('2026-12-01T10:00:00.001Z');
    expect(database.clock.createId()).toBe('fixed-id');
  });

  it('generates uuid ids by default', () => {
    const database = createTestDatabase({ databaseName: databaseName() });

    expect(database.clock.createId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
