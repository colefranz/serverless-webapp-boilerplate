import type { StorageWriteEvent, StorageWriteListener } from '../ports';

export interface WriteNotifier {
  notify(event: StorageWriteEvent): void;
  subscribe(listener: StorageWriteListener): () => void;
}

export function createWriteNotifier(): WriteNotifier {
  const listeners = new Set<StorageWriteListener>();
  return {
    notify(event) {
      for (const listener of [...listeners]) {
        try {
          listener(event);
        } catch {
          // A failing listener must not prevent committed writes from resolving.
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
