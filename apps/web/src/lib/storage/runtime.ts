import { createItemsService, type ItemsService } from '../../core/items';
import {
  createSnapshotService,
  type SnapshotService,
} from '../../core/snapshot';
import type { Storage } from '../../core/storage';
import { createIndexedDbStorage } from '../../core/storage/indexed-db/storage';

export interface StorageRuntime {
  readonly storage: Storage;
  readonly items: ItemsService;
  readonly snapshot: SnapshotService;
}

export class StorageUnavailableError extends Error {
  constructor(message = 'Local storage is not available in this browser.') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

function assertIndexedDbAvailable(): void {
  if (typeof indexedDB === 'undefined' || indexedDB === null) {
    throw new StorageUnavailableError();
  }
}

export function createRuntime(
  factory: () => Storage = () => createIndexedDbStorage(),
): StorageRuntime {
  assertIndexedDbAvailable();
  const storage = factory();
  return {
    storage,
    items: createItemsService(storage),
    snapshot: createSnapshotService(storage),
  };
}

export async function ensureStorageReady(
  runtime: StorageRuntime,
): Promise<void> {
  assertIndexedDbAvailable();
  try {
    await runtime.storage.items.read((reader) => reader.list());
  } catch {
    throw new StorageUnavailableError();
  }
}

let browserRuntime: StorageRuntime | null = null;

export function getBrowserStorage(): StorageRuntime {
  assertIndexedDbAvailable();
  if (!browserRuntime) {
    browserRuntime = createRuntime();
  }
  return browserRuntime;
}
