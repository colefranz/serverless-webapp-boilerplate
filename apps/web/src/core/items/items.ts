import {
  itemDraftSchema,
  itemRecordSchema,
  type ItemDraft,
  type ItemDraftInput,
  type ItemRecord,
} from '@branz/contracts';
import type { Storage } from '../storage';

export type ItemsErrorCode = 'not_found' | 'deleted' | 'invalid';

export class ItemsError extends Error {
  readonly code: ItemsErrorCode;
  readonly details?: unknown;

  constructor(code: ItemsErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'ItemsError';
    this.code = code;
    this.details = details;
  }
}

export interface ItemsService {
  list(): Promise<ItemRecord[]>;
  listActive(): Promise<ItemRecord[]>;
  get(id: string): Promise<ItemRecord | null>;
  create(draft: ItemDraftInput): Promise<ItemRecord>;
  update(id: string, draft: ItemDraftInput): Promise<ItemRecord>;
  softDelete(id: string): Promise<ItemRecord>;
  restore(id: string): Promise<ItemRecord>;
}

function parseDraft(draft: ItemDraftInput): ItemDraft {
  const parsed = itemDraftSchema.safeParse(draft);
  if (!parsed.success) {
    throw new ItemsError('invalid', 'Invalid item draft', parsed.error);
  }
  return parsed.data;
}

function parseRecord(record: ItemRecord): ItemRecord {
  const parsed = itemRecordSchema.safeParse(record);
  if (!parsed.success) {
    throw new ItemsError('invalid', 'Invalid item record', parsed.error);
  }
  return parsed.data;
}

function requireItem(item: ItemRecord | null, id: string): ItemRecord {
  if (!item) {
    throw new ItemsError('not_found', `Item ${id} not found`);
  }
  return item;
}

function requireActive(item: ItemRecord): ItemRecord {
  if (item.deletedAt !== null) {
    throw new ItemsError('deleted', `Item ${item.id} is deleted`);
  }
  return item;
}

export function createItemsService(storage: Storage): ItemsService {
  const { clock, items: store } = storage;

  return {
    list: () => store.read((reader) => reader.list()),

    async listActive() {
      const items = await store.read((reader) => reader.list());
      return items.filter((item) => item.deletedAt === null);
    },

    get: (id) => store.read((reader) => reader.get(id)),

    async create(draft) {
      const parsed = parseDraft(draft);
      return store.write(async (writer) => {
        const timestamp = clock.nextTimestamp();
        const item = parseRecord({
          id: clock.createId(),
          ...parsed,
          createdAt: timestamp,
          updatedAt: timestamp,
          deletedAt: null,
        });
        await writer.put(item);
        return item;
      });
    },

    async update(id, draft) {
      const parsed = parseDraft(draft);
      return store.write(async (writer) => {
        const existing = requireActive(requireItem(await writer.get(id), id));
        const item = parseRecord({
          ...existing,
          name: parsed.name,
          notes: parsed.notes,
          updatedAt: clock.nextTimestamp(),
        });
        await writer.put(item);
        return item;
      });
    },

    softDelete(id) {
      return store.write(async (writer) => {
        const existing = requireActive(requireItem(await writer.get(id), id));
        const timestamp = clock.nextTimestamp();
        const item = parseRecord({
          ...existing,
          updatedAt: timestamp,
          deletedAt: timestamp,
        });
        await writer.put(item);
        return item;
      });
    },

    restore(id) {
      return store.write(async (writer) => {
        const existing = requireItem(await writer.get(id), id);
        if (existing.deletedAt === null) {
          throw new ItemsError('invalid', `Item ${id} is not deleted`);
        }
        const item = parseRecord({
          ...existing,
          updatedAt: clock.nextTimestamp(),
          deletedAt: null,
        });
        await writer.put(item);
        return item;
      });
    },
  };
}
