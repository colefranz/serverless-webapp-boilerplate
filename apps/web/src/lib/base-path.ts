export function normalizeBasePath(value: string | undefined): string {
  const segments = (value ?? '').trim().split('/').filter(Boolean);

  return segments.length > 0 ? `/${segments.join('/')}` : '';
}

export const BASE_PATH = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);

export function withBasePath(path: string, basePath = BASE_PATH): string {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${basePath}${suffix}`;
}

export function stripBasePath(pathname: string, basePath = BASE_PATH): string {
  if (basePath === '') {
    return pathname;
  }
  if (pathname === basePath) {
    return '/';
  }
  if (pathname.startsWith(`${basePath}/`)) {
    return pathname.slice(basePath.length);
  }
  return pathname;
}
