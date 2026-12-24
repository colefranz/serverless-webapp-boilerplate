import type { Clock } from '@branz/local-first/storage';
import type { Storage, StorageClock } from '../ports';
import {
  createAppDatabase,
  type AppDatabase,
  type AppDatabaseOptions,
} from './database';
import { createItemsStore } from './items-store';
import { createSnapshotStore } from './snapshot-store';

export function createStorageClock(clock: Clock): StorageClock {
  return {
    now: () => clock.now(),
    nextTimestamp: () => clock.nextTimestamp(),
    createId: () => clock.createId(),
  };
}

export function createStorageFromDatabase(database: AppDatabase): Storage {
  return {
    clock: createStorageClock(database.clock),
    items: createItemsStore(database),
    snapshot: createSnapshotStore(database),
    onWrite: (listener) => database.onWrite(listener),
  };
}

export function createIndexedDbStorage(
  options: AppDatabaseOptions = {},
): Storage {
  return createStorageFromDatabase(createAppDatabase(options));
}
