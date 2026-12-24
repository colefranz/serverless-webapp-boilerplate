import {
  createJsonSettings,
  createWebStorageKeyValue,
  type KeyValueStore,
  type WebStorageLike,
} from '@branz/local-first/settings';
import {
  defaultSettings,
  parseSettings,
  type Settings,
} from '../../core/settings';

export const SETTINGS_KEY = 'local-first-boilerplate.settings.v1';

const STORAGE_UNAVAILABLE = 'localStorage is not available in this browser.';

export interface SettingsStore {
  read(): Settings;
  write(settings: Settings): void;
  reset(): void;
}

export interface BrowserSettingsStoreOptions {
  readonly storage?: WebStorageLike;
}

function resolveBrowserStorage(): WebStorageLike {
  if (typeof window === 'undefined') {
    throw new Error(STORAGE_UNAVAILABLE);
  }
  const storage = window.localStorage;
  if (!storage) {
    throw new Error(STORAGE_UNAVAILABLE);
  }
  return storage;
}

function createGuardedStorage(
  resolveStorage: () => WebStorageLike,
): WebStorageLike {
  return {
    getItem: (key) => resolveStorage().getItem(key),
    setItem: (key, value) => resolveStorage().setItem(key, value),
    removeItem: (key) => resolveStorage().removeItem(key),
  };
}

export function createBrowserSettingsStore(
  options: BrowserSettingsStoreOptions = {},
): SettingsStore {
  const explicitStorage = options.storage;
  const storage = createGuardedStorage(
    explicitStorage ? () => explicitStorage : resolveBrowserStorage,
  );
  const keyValue: KeyValueStore = createWebStorageKeyValue(storage);
  const jsonSettings = createJsonSettings<Settings>({
    store: keyValue,
    key: SETTINGS_KEY,
    parse: parseSettings,
    fallback: defaultSettings,
  });

  return {
    read() {
      try {
        return jsonSettings.read();
      } catch {
        return defaultSettings;
      }
    },
    write(settings) {
      jsonSettings.write(settings);
    },
    reset() {
      jsonSettings.clear();
    },
  };
}
