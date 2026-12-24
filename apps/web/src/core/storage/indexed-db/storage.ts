import type { Clock, IndexedDbDatabase } from '@branz/local-first/storage';
import type { Storage, StorageClock } from '../ports';
import {
  createAppDatabase,
  type AppDatabaseOptions,
  type AppStores,
} from './database';
import { createItemsStore } from './items-store';
import { createSnapshotStore } from './snapshot-store';
import { createWriteNotifier } from './write-notifier';

export function createStorageClock(clock: Clock): StorageClock {
  return {
    now: () => clock.now(),
    nextTimestamp: () => clock.nextTimestamp(),
    createId: () => clock.createId(),
  };
}

export function createStorageFromDatabase(
  database: IndexedDbDatabase<AppStores>,
): Storage {
  const notifier = createWriteNotifier();
  return {
    clock: createStorageClock(database.clock),
    items: createItemsStore(database, notifier),
    snapshot: createSnapshotStore(database, notifier),
    onWrite: (listener) => notifier.subscribe(listener),
  };
}

export function createIndexedDbStorage(
  options: AppDatabaseOptions = {},
): Storage {
  return createStorageFromDatabase(createAppDatabase(options));
}
