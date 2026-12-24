import { describe, expect, it } from 'vitest';
import { resolveStaticRequest } from './static-export';

const outDir = '/srv/out';

function createResolve(files: string[], basePath = '') {
  const fileSet = new Set(files);
  return (url: string | undefined, host: string | undefined = 'localhost') =>
    resolveStaticRequest({
      url,
      host,
      basePath,
      outDir,
      isFile: async (candidate) => fileSet.has(candidate),
    });
}

describe('resolveStaticRequest', () => {
  it('serves the root index with no-cache for HTML', async () => {
    const resolve = createResolve([`${outDir}/index.html`]);

    await expect(resolve('/')).resolves.toEqual({
      kind: 'file',
      status: 200,
      filePath: `${outDir}/index.html`,
      contentType: 'text/html; charset=utf-8',
      cacheControl: 'no-cache',
    });
  });

  it('marks hashed Next static assets immutable', async () => {
    const resolve = createResolve([`${outDir}/_next/static/chunks/app.js`]);

    await expect(resolve('/_next/static/chunks/app.js')).resolves.toEqual({
      kind: 'file',
      status: 200,
      filePath: `${outDir}/_next/static/chunks/app.js`,
      contentType: 'text/javascript; charset=utf-8',
      cacheControl: 'public, max-age=31536000, immutable',
    });
  });

  it('strips the base path and redirects the bare base path', async () => {
    const resolve = createResolve([`${outDir}/index.html`], '/repo');

    await expect(resolve('/repo/')).resolves.toMatchObject({
      kind: 'file',
      filePath: `${outDir}/index.html`,
    });
    await expect(resolve('/repo')).resolves.toEqual({
      kind: 'redirect',
      status: 301,
      location: '/repo/',
    });
    await expect(resolve('/repo?x=1')).resolves.toEqual({
      kind: 'redirect',
      status: 301,
      location: '/repo/?x=1',
    });
  });

  it('rejects requests outside the base path', async () => {
    const resolve = createResolve([`${outDir}/index.html`], '/repo');

    await expect(resolve('/other/')).resolves.toEqual({
      kind: 'not-found',
      status: 404,
    });
    await expect(resolve('/')).resolves.toEqual({
      kind: 'not-found',
      status: 404,
    });
  });

  it('redirects directories without a trailing slash, including dotted names', async () => {
    const resolve = createResolve(
      [`${outDir}/v1.0/index.html`, `${outDir}/docs/index.html`],
      '/repo',
    );

    await expect(resolve('/repo/v1.0')).resolves.toEqual({
      kind: 'redirect',
      status: 301,
      location: '/repo/v1.0/',
    });
    await expect(resolve('/repo/v1.0/')).resolves.toMatchObject({
      kind: 'file',
      filePath: `${outDir}/v1.0/index.html`,
    });
    await expect(resolve('/repo/docs?a=1')).resolves.toEqual({
      kind: 'redirect',
      status: 301,
      location: '/repo/docs/?a=1',
    });
  });

  it('returns not-found for missing assets', async () => {
    const resolve = createResolve([`${outDir}/index.html`]);

    await expect(resolve('/missing/')).resolves.toEqual({
      kind: 'not-found',
      status: 404,
    });
  });

  it('rejects encoded slashes, backslashes, and malformed URLs', async () => {
    const resolve = createResolve([`${outDir}/index.html`], '/repo');

    await expect(resolve('/repo/foo%2Fbar')).resolves.toEqual({
      kind: 'bad-request',
      status: 400,
    });
    await expect(resolve('/repo/foo%5Cbar')).resolves.toEqual({
      kind: 'bad-request',
      status: 400,
    });
    await expect(resolve('/repo/%')).resolves.toEqual({
      kind: 'bad-request',
      status: 400,
    });
    await expect(resolve('/repo/..%2f..%2fsecret')).resolves.toEqual({
      kind: 'bad-request',
      status: 400,
    });
  });

  it('rejects traversal segments that escape the base path', async () => {
    const resolve = createResolve(
      [`${outDir}/index.html`, `${outDir}/secret.txt`],
      '/repo',
    );

    await expect(resolve('/repo/%2e%2e/secret.txt')).resolves.toEqual({
      kind: 'not-found',
      status: 404,
    });
    await expect(resolve('/repo/../secret.txt')).resolves.toEqual({
      kind: 'not-found',
      status: 404,
    });
  });
});
