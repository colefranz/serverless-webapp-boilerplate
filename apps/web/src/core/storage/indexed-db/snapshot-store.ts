import type { SnapshotStore } from '../ports';
import { ITEMS_STORE, type AppDatabase } from './database';

export function createSnapshotStore(database: AppDatabase): SnapshotStore {
  return {
    async readAll() {
      const contents = await database.readStores([ITEMS_STORE]);
      return { items: [...contents.items] };
    },
    async replaceAll(contents, options) {
      await database.replaceStores(
        [ITEMS_STORE],
        { items: contents.items },
        { origin: options?.origin ?? 'local' },
      );
    },
  };
}
