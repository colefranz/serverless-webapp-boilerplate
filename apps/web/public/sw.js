const CACHE_PREFIX = 'local-first-boilerplate-';
const SW_VERSION = '__SW_VERSION__';
const PRECACHE = /*__SW_PRECACHE__*/ [];
const CACHE_NAME = `${CACHE_PREFIX}${SW_VERSION}`;
const scopeUrl = new URL(self.registration.scope);
const notFoundUrl = new URL('404.html', scopeUrl).href;

function routeAliasUrl(path) {
  if (path === 'index.html') {
    return scopeUrl.href;
  }

  if (path.endsWith('/index.html')) {
    return new URL(path.slice(0, -'index.html'.length), scopeUrl).href;
  }

  return null;
}

async function precache() {
  const entries = await Promise.all(
    PRECACHE.map(async (path) => {
      const url = new URL(path, scopeUrl);
      if (url.origin !== scopeUrl.origin) {
        throw new Error(`Refusing cross-origin precache path: ${path}`);
      }

      const response = await fetch(url, { cache: 'reload' });
      if (!response.ok) {
        throw new Error(
          `Precache request failed (${response.status}): ${path}`,
        );
      }

      return { href: url.href, alias: routeAliasUrl(path), response };
    }),
  );

  const cache = await caches.open(CACHE_NAME);
  await Promise.all(
    entries.map(async ({ href, alias, response }) => {
      if (alias) {
        await cache.put(href, response.clone());
        await cache.put(alias, response);
      } else {
        await cache.put(href, response);
      }
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== scopeUrl.origin) return;
  if (!url.pathname.startsWith(scopeUrl.pathname)) return;
  if (url.pathname === new URL('sw.js', scopeUrl).pathname) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

function isScopeRoot(url) {
  const rootPath = scopeUrl.pathname;
  return (
    url.pathname === rootPath ||
    (rootPath !== '/' && url.pathname === rootPath.slice(0, -1))
  );
}

async function cachedNavigation(cache, request) {
  const exact = await cache.match(request, { ignoreSearch: true });
  if (exact) return exact;

  const url = new URL(request.url);
  const candidate = new URL(url);
  if (url.pathname.endsWith('/')) {
    candidate.pathname = url.pathname.slice(0, -1);
  } else {
    candidate.pathname = `${url.pathname}/`;
  }

  if (candidate.pathname === url.pathname || !candidate.pathname) {
    return undefined;
  }

  return cache.match(candidate.href, { ignoreSearch: true });
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cachedNavigation(cache, request);
    if (cached) return cached;

    const requestUrl = new URL(request.url);
    if (isScopeRoot(requestUrl)) {
      const home = await cache.match(scopeUrl.href, { ignoreSearch: true });
      if (home) return home;

      const index = await cache.match(new URL('index.html', scopeUrl).href);
      if (index) return index;
    }

    const notFound = await cache.match(notFoundUrl);
    if (notFound) return notFound;

    return Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return Response.error();
  }
}
