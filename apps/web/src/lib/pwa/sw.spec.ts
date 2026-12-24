import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const scope = 'https://example.test/app/';

type Listener = (event: Record<string, unknown>) => void;
type FetchHandler = () => Response;

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

function createCacheStorage() {
  const stores = new Map<string, Map<string, Response>>();
  const keyFor = (input: unknown, ignoreSearch = false): string => {
    const raw =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : (input as { url: string }).url;
    const url = new URL(raw);
    if (ignoreSearch) {
      url.search = '';
    }
    return url.href;
  };

  const caches = {
    async open(name: string) {
      let store = stores.get(name);
      if (!store) {
        store = new Map();
        stores.set(name, store);
      }
      const entries = store;
      return {
        async match(input: unknown, options?: { ignoreSearch?: boolean }) {
          const found = entries.get(keyFor(input, options?.ignoreSearch));
          return found ? found.clone() : undefined;
        },
        async put(input: unknown, response: Response) {
          entries.set(keyFor(input), response.clone());
        },
      };
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name: string) {
      return stores.delete(name);
    },
  };

  return { caches, stores };
}

async function loadServiceWorker(options: {
  precache?: readonly string[];
  files?: Record<string, Response | FetchHandler>;
  version?: string;
  cacheStorage?: ReturnType<typeof createCacheStorage>;
}) {
  const template = await readFile(
    new URL('../../../public/sw.js', import.meta.url),
    'utf8',
  );
  const versionPlaceholder = "'__SW_VERSION__'";
  const precachePlaceholder = '/*__SW_PRECACHE__*/ []';
  if (
    !template.includes(versionPlaceholder) ||
    !template.includes(precachePlaceholder)
  ) {
    throw new Error('public/sw.js is missing precache placeholders');
  }
  const source = template
    .replace(
      versionPlaceholder,
      JSON.stringify(options.version ?? 'test-version'),
    )
    .replace(precachePlaceholder, JSON.stringify(options.precache ?? []));

  const listeners = new Map<string, Listener>();
  const skipWaiting = vi.fn(async () => undefined);
  const claimed = vi.fn(async () => undefined);
  const cacheStorage = options.cacheStorage ?? createCacheStorage();
  let offline = false;

  const self = {
    registration: { scope },
    addEventListener(type: string, listener: Listener) {
      listeners.set(type, listener);
    },
    skipWaiting,
    clients: { claim: claimed },
  };

  const fetchMock = vi.fn(async (input: unknown) => {
    if (offline) {
      throw new TypeError('offline');
    }
    const raw =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : (input as { url: string }).url;
    const pathname = new URL(raw).pathname;
    const relative = pathname.startsWith('/app/')
      ? pathname.slice('/app/'.length)
      : pathname.slice(1);
    const entry = options.files?.[relative];
    if (!entry) {
      return html('missing', 404);
    }
    return typeof entry === 'function' ? entry() : entry.clone();
  });

  vm.runInNewContext(source, {
    self,
    caches: cacheStorage.caches,
    fetch: fetchMock,
    URL,
    Response,
  });

  function dispatch(type: string, event: Record<string, unknown>) {
    const listener = listeners.get(type);
    if (!listener) {
      throw new Error(`No listener for ${type}`);
    }
    listener(event);
  }

  async function install() {
    let pending: Promise<unknown> | undefined;
    dispatch('install', {
      waitUntil(promise: Promise<unknown>) {
        pending = promise;
      },
    });
    await pending;
  }

  async function activate() {
    let pending: Promise<unknown> | undefined;
    dispatch('activate', {
      waitUntil(promise: Promise<unknown>) {
        pending = promise;
      },
    });
    await pending;
  }

  async function navigate(path: string): Promise<Response> {
    let pending: Promise<Response> | undefined;
    dispatch('fetch', {
      request: {
        url: new URL(path, scope).href,
        method: 'GET',
        mode: 'navigate',
      },
      respondWith(promise: Promise<Response>) {
        pending = promise;
      },
    });
    if (!pending) {
      throw new Error('Navigation was not handled');
    }
    return pending;
  }

  return {
    install,
    activate,
    navigate,
    setOffline(value: boolean) {
      offline = value;
    },
    skipWaiting,
    stores: cacheStorage.stores,
  };
}

const exportFiles = {
  'index.html': html('<h1>Home</h1>'),
  'route/index.html': html('<h1>Route</h1>'),
  '404.html': html('<h1>Not found</h1>'),
};

describe('service worker', () => {
  it('precaches exports, aliases routes, and activates new cache', async () => {
    const sw = await loadServiceWorker({
      precache: ['404.html', 'index.html', 'route/index.html'],
      files: exportFiles,
    });

    await sw.install();

    expect(sw.skipWaiting).toHaveBeenCalledTimes(1);
    sw.setOffline(true);
    await expect((await sw.navigate('./')).text()).resolves.toContain('Home');
    await expect((await sw.navigate('./route/')).text()).resolves.toContain(
      'Route',
    );
    await expect((await sw.navigate('./route')).text()).resolves.toContain(
      'Route',
    );
  });

  it('rejects installation without writing caches when precache fails', async () => {
    const failedStatus = await loadServiceWorker({
      precache: ['index.html', 'missing.html'],
      files: exportFiles,
    });
    await expect(failedStatus.install()).rejects.toThrow();
    expect(failedStatus.skipWaiting).not.toHaveBeenCalled();
    expect(failedStatus.stores.size).toBe(0);

    const networkError = await loadServiceWorker({
      precache: ['index.html', 'broken.html'],
      files: {
        ...exportFiles,
        'broken.html': () => {
          throw new TypeError('network failed');
        },
      },
    });
    await expect(networkError.install()).rejects.toThrow();
    expect(networkError.skipWaiting).not.toHaveBeenCalled();
    expect(networkError.stores.size).toBe(0);
  });

  it('leaves the active cache untouched when installation fails', async () => {
    const cacheStorage = createCacheStorage();
    const active = await loadServiceWorker({
      version: 'v1',
      precache: ['index.html'],
      files: exportFiles,
      cacheStorage,
    });
    await active.install();

    const failing = await loadServiceWorker({
      version: 'v1',
      precache: ['index.html', 'missing.html'],
      files: {
        ...exportFiles,
        'index.html': html('<h1>Updated</h1>'),
      },
      cacheStorage,
    });
    await expect(failing.install()).rejects.toThrow();
    expect(failing.skipWaiting).not.toHaveBeenCalled();
    expect([...cacheStorage.stores.keys()]).toEqual([
      'local-first-boilerplate-v1',
    ]);

    active.setOffline(true);
    await expect((await active.navigate('./')).text()).resolves.toContain(
      'Home',
    );
  });

  it('installs a fresh cache when the worker version changes and purges old caches on activate', async () => {
    const cacheStorage = createCacheStorage();
    const initial = await loadServiceWorker({
      version: 'v1',
      precache: ['index.html'],
      files: exportFiles,
      cacheStorage,
    });
    await initial.install();

    const updated = await loadServiceWorker({
      version: 'v2',
      precache: ['index.html'],
      files: {
        ...exportFiles,
        'index.html': html('<h1>Updated</h1>'),
      },
      cacheStorage,
    });
    await updated.install();
    expect([...cacheStorage.stores.keys()].sort()).toEqual([
      'local-first-boilerplate-v1',
      'local-first-boilerplate-v2',
    ]);

    await updated.activate();
    expect([...cacheStorage.stores.keys()]).toEqual([
      'local-first-boilerplate-v2',
    ]);

    updated.setOffline(true);
    await expect((await updated.navigate('./')).text()).resolves.toContain(
      'Updated',
    );
  });

  it('falls back to cached 404 for non-root navigations and cached index for root', async () => {
    const sw = await loadServiceWorker({
      precache: ['404.html', 'index.html'],
      files: exportFiles,
    });
    await sw.install();
    sw.setOffline(true);

    await expect((await sw.navigate('./')).text()).resolves.toContain('Home');
    await expect((await sw.navigate('./missing/')).text()).resolves.toContain(
      'Not found',
    );
    await expect((await sw.navigate('./missing')).text()).resolves.toContain(
      'Not found',
    );
  });
});
