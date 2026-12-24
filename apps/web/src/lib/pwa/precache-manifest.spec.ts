import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildPrecacheManifest } from './precache-manifest';

const directories: string[] = [];

async function createFixture() {
  const root = await mkdtemp(join(tmpdir(), 'precache-manifest-'));
  directories.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe('buildPrecacheManifest', () => {
  it('collects sorted relative paths while excluding sw, maps, and dotfiles', async () => {
    const outDir = await createFixture();
    await mkdir(join(outDir, '_next', 'static'), { recursive: true });
    await mkdir(join(outDir, '.hidden'), { recursive: true });
    await writeFile(join(outDir, 'index.html'), '<html></html>');
    await writeFile(join(outDir, '404.html'), '<html>404</html>');
    await writeFile(join(outDir, 'sw.js'), 'self.addEventListener');
    await writeFile(join(outDir, '.nojekyll'), '');
    await writeFile(join(outDir, '.hidden', 'secret.txt'), '');
    await writeFile(
      join(outDir, '_next', 'static', 'app.js'),
      'console.log(1)',
    );
    await writeFile(join(outDir, '_next', 'static', 'app.js.map'), '{}');

    const manifest = await buildPrecacheManifest(outDir);

    expect(manifest.files).toEqual([
      '404.html',
      '_next/static/app.js',
      'index.html',
    ]);
    expect(manifest.version).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes the version when content or paths change', async () => {
    const outDir = await createFixture();
    await writeFile(join(outDir, 'index.html'), '<html>v1</html>');

    const initial = await buildPrecacheManifest(outDir);
    const repeated = await buildPrecacheManifest(outDir);
    expect(repeated.version).toBe(initial.version);

    await writeFile(join(outDir, 'index.html'), '<html>v2</html>');
    const edited = await buildPrecacheManifest(outDir);
    expect(edited.version).not.toBe(initial.version);

    await writeFile(join(outDir, 'extra.html'), '<html>v2</html>');
    const expanded = await buildPrecacheManifest(outDir);
    expect(expanded.version).not.toBe(edited.version);
  });

  it('changes the version when the service worker template changes', async () => {
    const outDir = await createFixture();
    await writeFile(join(outDir, 'index.html'), '<html>v1</html>');

    const initial = await buildPrecacheManifest(outDir, {
      swTemplate: 'const version = 1;',
    });
    const repeated = await buildPrecacheManifest(outDir, {
      swTemplate: 'const version = 1;',
    });
    expect(repeated.version).toBe(initial.version);

    const changedTemplate = await buildPrecacheManifest(outDir, {
      swTemplate: 'const version = 2;',
    });
    expect(changedTemplate.version).not.toBe(initial.version);
  });
});
