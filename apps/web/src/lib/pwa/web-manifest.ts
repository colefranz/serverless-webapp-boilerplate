import type { MetadataRoute } from 'next';
import { withBasePath } from '../base-path';
import { themeBackground } from '../theme-colors';

export function buildWebManifest(basePath = ''): MetadataRoute.Manifest {
  const root = withBasePath('/', basePath);

  return {
    name: 'Local-first Boilerplate',
    short_name: 'Boilerplate',
    description: 'A local-first, browser-only item list backed by IndexedDB',
    id: root,
    start_url: root,
    scope: root,
    display: 'standalone',
    background_color: themeBackground,
    theme_color: themeBackground,
    icons: [
      {
        src: withBasePath('/icons/icon-192.png', basePath),
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: withBasePath('/icons/icon-512.png', basePath),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: withBasePath('/icons/icon-maskable-512.png', basePath),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: withBasePath('/icons/apple-touch-icon.png', basePath),
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
