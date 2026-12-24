import type { MetadataRoute } from 'next';
import { BASE_PATH } from '../lib/base-path';
import { buildWebManifest } from '../lib/pwa/web-manifest';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return buildWebManifest(BASE_PATH);
}
