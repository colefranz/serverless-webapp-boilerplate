import { describe, expect, it } from 'vitest';
import {
  STORAGE_SNAPSHOT_VERSION,
  itemDraftSchema,
  itemRecordSchema,
  storageSnapshotSchema,
} from './index.js';

const validItem = {
  id: '0f8fad5b-d9cb-469f-a165-70867728950e',
  name: 'Example item',
  notes: 'some notes',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
};

describe('itemRecordSchema', () => {
  it('accepts a valid record', () => {
    expect(itemRecordSchema.parse(validItem)).toEqual(validItem);
  });

  it('applies defaults for notes and deletedAt', () => {
    const parsed = itemRecordSchema.parse({
      ...validItem,
      notes: undefined,
      deletedAt: undefined,
    });

    expect(parsed.notes).toBe('');
    expect(parsed.deletedAt).toBeNull();
  });

  it('trims the name and rejects blank names', () => {
    expect(
      itemRecordSchema.parse({ ...validItem, name: '  trimmed  ' }).name,
    ).toBe('trimmed');
    expect(() =>
      itemRecordSchema.parse({ ...validItem, name: '   ' }),
    ).toThrow();
  });

  it('rejects invalid ids and timestamps', () => {
    expect(() =>
      itemRecordSchema.parse({ ...validItem, id: 'not-a-uuid' }),
    ).toThrow();
    expect(() =>
      itemRecordSchema.parse({ ...validItem, createdAt: 'yesterday' }),
    ).toThrow();
  });
});

describe('itemDraftSchema', () => {
  it('trims the name and defaults notes', () => {
    expect(itemDraftSchema.parse({ name: '  Draft  ' })).toEqual({
      name: 'Draft',
      notes: '',
    });
  });

  it('keeps provided notes', () => {
    expect(itemDraftSchema.parse({ name: 'Draft', notes: 'details' })).toEqual({
      name: 'Draft',
      notes: 'details',
    });
  });

  it('rejects blank names', () => {
    expect(() => itemDraftSchema.parse({ name: '   ' })).toThrow();
  });

  it('rejects names longer than 200 characters', () => {
    expect(() => itemDraftSchema.parse({ name: 'x'.repeat(201) })).toThrow();
    expect(itemDraftSchema.parse({ name: 'x'.repeat(200) }).name).toHaveLength(
      200,
    );
  });
});

describe('storageSnapshotSchema', () => {
  it('accepts a versioned snapshot with items', () => {
    const snapshot = {
      version: STORAGE_SNAPSHOT_VERSION,
      exportedAt: '2026-01-03T00:00:00.000Z',
      items: [validItem],
    };

    expect(storageSnapshotSchema.parse(snapshot)).toEqual(snapshot);
  });

  it('rejects unsupported versions', () => {
    expect(() =>
      storageSnapshotSchema.parse({
        version: STORAGE_SNAPSHOT_VERSION + 1,
        exportedAt: '2026-01-03T00:00:00.000Z',
        items: [],
      }),
    ).toThrow();
  });
});
