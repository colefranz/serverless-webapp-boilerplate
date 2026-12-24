import { extname, join, normalize, sep } from 'node:path';

export type StaticExportResponse =
  | {
      kind: 'file';
      status: 200;
      filePath: string;
      contentType: string;
      cacheControl: string | undefined;
    }
  | { kind: 'redirect'; status: 301; location: string }
  | { kind: 'not-found'; status: 404 }
  | { kind: 'bad-request'; status: 400 };

export interface ResolveStaticRequestOptions {
  url: string | undefined;
  host: string | undefined;
  basePath: string;
  outDir: string;
  isFile: (filePath: string) => Promise<boolean>;
}

const CONTENT_TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const UNSAFE_ESCAPES = /%(?:2f|5c|00)/i;

function parseRequestUrl(
  url: string | undefined,
  host: string | undefined,
): URL | undefined {
  try {
    return new URL(url ?? '/', `http://${host || 'localhost'}`);
  } catch {
    return undefined;
  }
}

function decodePathname(pathname: string): string | undefined {
  if (UNSAFE_ESCAPES.test(pathname)) {
    return undefined;
  }

  try {
    const decoded = decodeURIComponent(pathname);
    return decoded.includes('\0') || decoded.includes('\\')
      ? undefined
      : decoded;
  } catch {
    return undefined;
  }
}

function fileResponse(
  filePath: string,
  relativePath: string,
): StaticExportResponse {
  const extension = extname(filePath);
  const cacheControl =
    extension === '.html'
      ? 'no-cache'
      : relativePath.includes('/_next/static/')
        ? 'public, max-age=31536000, immutable'
        : undefined;

  return {
    kind: 'file',
    status: 200,
    filePath,
    contentType: CONTENT_TYPES[extension] ?? 'application/octet-stream',
    cacheControl,
  };
}

export async function resolveStaticRequest({
  url,
  host,
  basePath,
  outDir,
  isFile,
}: ResolveStaticRequestOptions): Promise<StaticExportResponse> {
  const requestUrl = parseRequestUrl(url, host);
  if (!requestUrl) {
    return { kind: 'bad-request', status: 400 };
  }

  const pathname = decodePathname(requestUrl.pathname);
  if (pathname === undefined) {
    return { kind: 'bad-request', status: 400 };
  }

  const { search } = requestUrl;

  if (basePath) {
    if (pathname === basePath) {
      return {
        kind: 'redirect',
        status: 301,
        location: `${basePath}/${search}`,
      };
    }

    if (!pathname.startsWith(`${basePath}/`)) {
      return { kind: 'not-found', status: 404 };
    }
  }

  const relativePath = basePath
    ? pathname.slice(basePath.length) || '/'
    : pathname;
  const candidate = normalize(join(outDir, relativePath));

  if (candidate !== outDir && !candidate.startsWith(`${outDir}${sep}`)) {
    return { kind: 'not-found', status: 404 };
  }

  const hasTrailingSlash = relativePath.endsWith('/');

  if (!hasTrailingSlash && (await isFile(candidate))) {
    return fileResponse(candidate, relativePath);
  }

  const index = join(candidate, 'index.html');
  if (!(await isFile(index))) {
    return { kind: 'not-found', status: 404 };
  }

  if (!hasTrailingSlash) {
    return {
      kind: 'redirect',
      status: 301,
      location: `${pathname}/${search}`,
    };
  }

  return fileResponse(index, relativePath);
}
