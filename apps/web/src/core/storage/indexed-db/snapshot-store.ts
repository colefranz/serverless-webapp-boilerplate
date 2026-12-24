import { itemRecordSchema } from '@branz/contracts';
import type { IndexedDbDatabase } from '@branz/local-first/storage';
import type { SnapshotStore } from '../ports';
import { ITEMS_STORE, type AppStores } from './database';
import type { WriteNotifier } from './write-notifier';

export function createSnapshotStore(
  database: IndexedDbDatabase<AppStores>,
  notifier: WriteNotifier,
): SnapshotStore {
  return {
    async readAll() {
      const contents = await database.readStores([ITEMS_STORE]);
      return { items: [...contents.items] };
    },
    async replaceAll(contents, options) {
      const items = contents.items.map((item) => itemRecordSchema.parse(item));
      await database.replaceStores([ITEMS_STORE], { items });
      notifier.notify({ origin: options?.origin ?? 'local' });
    },
  };
}
