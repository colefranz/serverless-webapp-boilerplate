import {
  createJsonSettings,
  createLocalStorageKeyValue,
  isSettingsError,
  type WebStorageLike,
} from '@branz/local-first/settings';
import {
  defaultSettings,
  parseSettings,
  type Settings,
} from '../../core/settings';

export const SETTINGS_KEY = 'local-first-boilerplate.settings.v1';

export interface SettingsStore {
  read(): Settings;
  write(settings: Settings): void;
  reset(): void;
}

export interface BrowserSettingsStoreOptions {
  readonly storage?: WebStorageLike;
}

export function createBrowserSettingsStore(
  options: BrowserSettingsStoreOptions = {},
): SettingsStore {
  const jsonSettings = createJsonSettings<Settings>({
    store: createLocalStorageKeyValue({ storage: options.storage }),
    key: SETTINGS_KEY,
    parse: parseSettings,
    fallback: defaultSettings,
  });

  return {
    read() {
      try {
        return jsonSettings.read();
      } catch (error) {
        if (isSettingsError(error)) {
          return defaultSettings;
        }
        throw error;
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
