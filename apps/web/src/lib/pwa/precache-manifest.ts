import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

export interface PrecacheManifest {
  version: string;
  files: string[];
}

export interface PrecacheManifestOptions {
  swTemplate?: string;
}

async function listFiles(
  outDir: string,
  directory = outDir,
): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(outDir, path)));
    } else if (entry.isFile()) {
      files.push(relative(outDir, path).split(sep).join('/'));
    }
  }

  return files;
}

function isPrecached(file: string): boolean {
  return (
    file !== 'sw.js' &&
    !file.endsWith('.map') &&
    !file.split('/').some((segment) => segment.startsWith('.'))
  );
}

export async function buildPrecacheManifest(
  outDir: string,
  { swTemplate }: PrecacheManifestOptions = {},
): Promise<PrecacheManifest> {
  const files = (await listFiles(outDir)).filter(isPrecached).sort();
  const hash = createHash('sha256');

  for (const file of files) {
    const content = await readFile(join(outDir, file));
    hash.update(file);
    hash.update('\0');
    hash.update(content);
    hash.update('\0');
  }

  if (swTemplate !== undefined) {
    hash.update('sw-template');
    hash.update('\0');
    hash.update(swTemplate);
    hash.update('\0');
  }

  return { version: hash.digest('hex'), files };
}
