import type { ItemRecord } from '@branz/contracts';

export const V1_SCHEMA_FIXTURE = {
  databaseName: 'local-first-boilerplate',
  version: 1,
  stores: [
    {
      name: 'items',
      keyPath: 'id',
      indexes: [{ name: 'by_updated', keyPath: 'updatedAt', unique: false }],
    },
  ],
} as const;

const ACTIVE_ITEM_ID = '11111111-1111-4111-8111-111111111111';
const DELETED_ITEM_ID = '22222222-2222-4222-8222-222222222222';

const CREATED_AT = '2026-01-01T00:00:00.000Z';

const activeItem: ItemRecord = {
  id: ACTIVE_ITEM_ID,
  name: 'Fixture item',
  notes: 'Fixture notes',
  createdAt: CREATED_AT,
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
};

const deletedItem: ItemRecord = {
  id: DELETED_ITEM_ID,
  name: 'Deleted fixture item',
  notes: '',
  createdAt: CREATED_AT,
  updatedAt: '2026-01-03T00:00:00.000Z',
  deletedAt: '2026-01-03T00:00:00.000Z',
};

export const V1_ITEMS_FIXTURE: ItemRecord[] = [activeItem, deletedItem];
