import type { WebStorageLike } from '@branz/local-first/settings';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../core/settings';
import { SETTINGS_KEY, createBrowserSettingsStore } from './settings-store';

afterEach(() => {
  vi.unstubAllGlobals();
});

interface FakeStorage extends WebStorageLike {
  readonly values: Map<string, string>;
}

function createFakeStorage(initial: Record<string, string> = {}): FakeStorage {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

describe('browser settings store', () => {
  it('returns defaults when storage is empty', () => {
    const store = createBrowserSettingsStore({ storage: createFakeStorage() });

    expect(store.read()).toEqual(defaultSettings);
  });

  it('round-trips settings through storage under the app key', () => {
    const storage = createFakeStorage();
    const store = createBrowserSettingsStore({ storage });

    store.write({ showArchivedByDefault: true });

    expect(storage.values.get(SETTINGS_KEY)).toBe(
      JSON.stringify({ showArchivedByDefault: true }),
    );
    expect(store.read()).toEqual({ showArchivedByDefault: true });
  });

  it('falls back to defaults for corrupt or invalid stored values', () => {
    const corrupt = createBrowserSettingsStore({
      storage: createFakeStorage({ [SETTINGS_KEY]: '{not json' }),
    });
    const invalid = createBrowserSettingsStore({
      storage: createFakeStorage({
        [SETTINGS_KEY]: JSON.stringify({ showArchivedByDefault: 'yes' }),
      }),
    });

    expect(corrupt.read()).toEqual(defaultSettings);
    expect(invalid.read()).toEqual(defaultSettings);
  });

  it('falls back to defaults when reading storage throws', () => {
    const storage = createFakeStorage();
    storage.getItem = () => {
      throw new Error('storage blocked');
    };
    const store = createBrowserSettingsStore({ storage });

    expect(store.read()).toEqual(defaultSettings);
  });

  it('propagates write failures when storage is blocked', () => {
    const storage = createFakeStorage();
    storage.setItem = () => {
      throw new Error('quota exceeded');
    };
    const store = createBrowserSettingsStore({ storage });

    expect(() => store.write(defaultSettings)).toThrow('quota exceeded');
  });

  it('reads defaults and throws writes when localStorage is unavailable', () => {
    const store = createBrowserSettingsStore();

    expect(store.read()).toEqual(defaultSettings);
    expect(() => store.write({ showArchivedByDefault: true })).toThrow(
      'localStorage is not available',
    );
  });

  it('reads defaults and throws writes when localStorage access is blocked', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('security blocked');
      },
    });
    const store = createBrowserSettingsStore();

    expect(store.read()).toEqual(defaultSettings);
    expect(() => store.write({ showArchivedByDefault: true })).toThrow(
      'security blocked',
    );
  });

  it('resets back to defaults', () => {
    const storage = createFakeStorage();
    const store = createBrowserSettingsStore({ storage });
    store.write({ showArchivedByDefault: true });

    store.reset();

    expect(storage.values.has(SETTINGS_KEY)).toBe(false);
    expect(store.read()).toEqual(defaultSettings);
  });
});
