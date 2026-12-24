import type { ItemRecord } from '@branz/contracts';

export interface StorageClock {
  now(): Date;
  nextTimestamp(): string;
  createId(): string;
}

export interface ItemsReader {
  get(id: string): Promise<ItemRecord | null>;
  list(): Promise<ItemRecord[]>;
}

export interface ItemsWriter extends ItemsReader {
  put(item: ItemRecord): Promise<void>;
}

export interface ItemsStore {
  read<R>(work: (reader: ItemsReader) => Promise<R>): Promise<R>;
  write<R>(work: (writer: ItemsWriter) => Promise<R>): Promise<R>;
}

export interface SnapshotContents {
  readonly items: ItemRecord[];
}

export interface SnapshotStore {
  readAll(): Promise<SnapshotContents>;
  replaceAll(
    contents: SnapshotContents,
    options?: SnapshotReplaceOptions,
  ): Promise<void>;
}

export interface SnapshotReplaceOptions {
  readonly origin?: WriteOrigin;
}

export type WriteOrigin = 'local' | 'remote';

export interface StorageWriteEvent {
  readonly stores: readonly string[];
  readonly origin: WriteOrigin;
}

export type StorageWriteListener = (event: StorageWriteEvent) => void;

export interface Storage {
  readonly clock: StorageClock;
  readonly items: ItemsStore;
  readonly snapshot: SnapshotStore;
  onWrite(listener: StorageWriteListener): () => void;
}
