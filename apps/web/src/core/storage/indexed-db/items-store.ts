import type { StoreHandles } from '@branz/local-first/storage';
import type { ItemsReader, ItemsStore, ItemsWriter } from '../ports';
import {
  ITEMS_BY_UPDATED_INDEX,
  ITEMS_STORE,
  type AppDatabase,
  type AppSchemas,
} from './database';

type ItemsHandle = StoreHandles<AppSchemas, 'items'>['items'];

function createItemsReader(handle: ItemsHandle): ItemsReader {
  return {
    get: (id) => handle.get(id),
    list: () => handle.getAllByIndex(ITEMS_BY_UPDATED_INDEX),
  };
}

function createItemsWriter(handle: ItemsHandle): ItemsWriter {
  return {
    ...createItemsReader(handle),
    async put(item) {
      await handle.put(item);
    },
  };
}

export function createItemsStore(database: AppDatabase): ItemsStore {
  return {
    read(work) {
      return database.read([ITEMS_STORE], (stores) =>
        work(createItemsReader(stores.items)),
      );
    },
    write(work) {
      return database.write([ITEMS_STORE], (stores) =>
        work(createItemsWriter(stores.items)),
      );
    },
  };
}
