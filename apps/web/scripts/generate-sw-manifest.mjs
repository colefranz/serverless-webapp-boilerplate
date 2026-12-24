import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPrecacheManifest } from '../src/lib/pwa/precache-manifest.ts';

const projectDir = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(projectDir, 'out');
const templatePath = join(projectDir, 'public', 'sw.js');
const VERSION_PLACEHOLDER = "'__SW_VERSION__'";
const PRECACHE_PLACEHOLDER = '/*__SW_PRECACHE__*/ []';
const PLACEHOLDER_TOKENS = ['__SW_VERSION__', '__SW_PRECACHE__'];

const template = await readFile(templatePath, 'utf8');
if (
  !template.includes(VERSION_PLACEHOLDER) ||
  !template.includes(PRECACHE_PLACEHOLDER)
) {
  throw new Error('public/sw.js is missing precache placeholders');
}

const manifest = await buildPrecacheManifest(outDir, { swTemplate: template });
const source = template
  .replace(VERSION_PLACEHOLDER, () => JSON.stringify(manifest.version))
  .replace(PRECACHE_PLACEHOLDER, () => JSON.stringify(manifest.files));

for (const token of PLACEHOLDER_TOKENS) {
  if (source.includes(token)) {
    throw new Error(`Generated service worker still contains ${token}`);
  }
}

await writeFile(join(outDir, 'sw.js'), source);
