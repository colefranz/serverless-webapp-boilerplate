import {
  isSettingsError,
  type WebStorageLike,
} from '@branz/local-first/settings';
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

function captureError(work: () => unknown): unknown {
  try {
    work();
  } catch (error) {
    return error;
  }
  throw new Error('Expected operation to throw');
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
    const cause = new Error('quota exceeded');
    storage.setItem = () => {
      throw cause;
    };
    const store = createBrowserSettingsStore({ storage });

    const error = captureError(() => store.write(defaultSettings));
    expect(isSettingsError(error)).toBe(true);
    expect(error).toMatchObject({ reason: 'storage-write', cause });
  });

  it('reads defaults and throws writes when localStorage is unavailable', () => {
    const store = createBrowserSettingsStore();

    expect(store.read()).toEqual(defaultSettings);
    const error = captureError(() =>
      store.write({ showArchivedByDefault: true }),
    );
    expect(error).toMatchObject({ reason: 'storage-unavailable' });
  });

  it('reads defaults and throws writes when localStorage access is blocked', () => {
    const cause = new Error('security blocked');
    vi.stubGlobal('window', {
      get localStorage() {
        throw cause;
      },
    });
    const store = createBrowserSettingsStore();

    expect(store.read()).toEqual(defaultSettings);
    const error = captureError(() =>
      store.write({ showArchivedByDefault: true }),
    );
    expect(error).toMatchObject({ reason: 'storage-unavailable', cause });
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
