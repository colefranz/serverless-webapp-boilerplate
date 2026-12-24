import { itemRecordSchema } from '@branz/contracts';
import type {
  IndexedDbDatabase,
  ObjectStoreHandle,
} from '@branz/local-first/storage';
import type { ItemsReader, ItemsStore, ItemsWriter } from '../ports';
import {
  ITEMS_BY_UPDATED_INDEX,
  ITEMS_STORE,
  type AppStores,
} from './database';
import type { WriteNotifier } from './write-notifier';

function createItemsReader(
  handle: ObjectStoreHandle<AppStores['items']>,
): ItemsReader {
  return {
    get: (id) => handle.get(id),
    list: () => handle.getAllByIndex(ITEMS_BY_UPDATED_INDEX),
  };
}

function createItemsWriter(
  handle: ObjectStoreHandle<AppStores['items']>,
): ItemsWriter {
  return {
    ...createItemsReader(handle),
    async put(item) {
      await handle.put(itemRecordSchema.parse(item));
    },
  };
}

export function createItemsStore(
  database: IndexedDbDatabase<AppStores>,
  notifier: WriteNotifier,
): ItemsStore {
  return {
    read(work) {
      return database.read([ITEMS_STORE], (stores) =>
        work(createItemsReader(stores.items)),
      );
    },
    async write(work) {
      const result = await database.write([ITEMS_STORE], (stores) =>
        work(createItemsWriter(stores.items)),
      );
      notifier.notify({ origin: 'local' });
      return result;
    },
  };
}
