import { itemRecordSchema, type ItemRecord } from '@branz/contracts';
import {
  createDatabase,
  defineDatabase,
  type DatabaseDefinition,
  type IndexedDbDatabase,
} from '@branz/local-first/storage';

export const DATABASE_NAME = 'local-first-boilerplate';
export const DATABASE_VERSION = 1;

export const ITEMS_STORE = 'items';
export const ITEMS_BY_UPDATED_INDEX = 'by_updated';

export type AppStores = { items: ItemRecord };

export interface AppDatabaseOptions {
  readonly databaseName?: string;
  readonly now?: () => Date;
  readonly createId?: () => string;
  readonly onWrite?: () => void;
}

export function defineAppDatabase(
  databaseName = DATABASE_NAME,
): DatabaseDefinition<AppStores> {
  return defineDatabase<AppStores>({
    name: databaseName,
    version: DATABASE_VERSION,
    stores: {
      items: {
        keyPath: 'id',
        indexes: [
          {
            name: ITEMS_BY_UPDATED_INDEX,
            keyPath: 'updatedAt',
            unique: false,
          },
        ],
        parse: (value) => itemRecordSchema.parse(value),
      },
    },
  });
}

export function createAppDatabase(
  options: AppDatabaseOptions = {},
): IndexedDbDatabase<AppStores> {
  return createDatabase(defineAppDatabase(options.databaseName), {
    now: options.now,
    createId: options.createId,
    onWrite: options.onWrite,
  });
}
