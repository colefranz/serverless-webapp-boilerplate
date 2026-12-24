import { z } from 'zod';

export const itemRecordSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(200),
  notes: z.string().default(''),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable().default(null),
});
export type ItemRecord = z.infer<typeof itemRecordSchema>;

export const itemDraftSchema = itemRecordSchema.pick({
  name: true,
  notes: true,
});
export type ItemDraftInput = z.input<typeof itemDraftSchema>;
export type ItemDraft = z.output<typeof itemDraftSchema>;

export const STORAGE_SNAPSHOT_VERSION = 1;

export const storageSnapshotSchema = z.object({
  version: z.literal(STORAGE_SNAPSHOT_VERSION),
  exportedAt: z.iso.datetime(),
  items: z.array(itemRecordSchema),
});
export type StorageSnapshot = z.infer<typeof storageSnapshotSchema>;
