import { itemRecordSchema } from '@branz/contracts';
import {
  createDatabase,
  defineDatabase,
  type IndexedDbDatabase,
  type SchemasOf,
  type StoresOf,
} from '@branz/local-first/storage';

export const DATABASE_NAME = 'local-first-boilerplate';
export const DATABASE_VERSION = 1;

export const ITEMS_STORE = 'items';
export const ITEMS_BY_UPDATED_INDEX = 'by_updated';

export interface AppDatabaseOptions {
  readonly databaseName?: string;
  readonly now?: () => Date;
  readonly createId?: () => string;
}

export function defineAppDatabase(databaseName = DATABASE_NAME) {
  return defineDatabase({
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
        validate: (value) => itemRecordSchema.parse(value),
      },
    },
  });
}

export type AppDatabaseDefinition = ReturnType<typeof defineAppDatabase>;
export type AppSchemas = SchemasOf<AppDatabaseDefinition>;
export type AppStores = StoresOf<AppSchemas>;
export type AppDatabase = IndexedDbDatabase<AppSchemas>;

export function createAppDatabase(
  options: AppDatabaseOptions = {},
): AppDatabase {
  return createDatabase(defineAppDatabase(options.databaseName), {
    now: options.now,
    createId: options.createId,
  });
}
