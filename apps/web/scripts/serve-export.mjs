import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import nextEnv from '@next/env';

const projectDir = fileURLToPath(new URL('../', import.meta.url));
nextEnv.loadEnvConfig(projectDir);

const { BASE_PATH } = await import('../src/lib/base-path.ts');
const { resolveStaticRequest } = await import('../src/lib/static-export.ts');

const outDir = resolve(fileURLToPath(new URL('../out/', import.meta.url)));
const port = Number(process.env.PREVIEW_PORT ?? 3101);
const host = process.env.PREVIEW_HOST ?? 'localhost';

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function sendNotFound(request, response) {
  const page = join(outDir, '404.html');

  if (await isFile(page)) {
    response.writeHead(404, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-cache',
    });
    if (request.method === 'HEAD') {
      response.end();
    } else {
      createReadStream(page).pipe(response);
    }
    return;
  }

  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  response.end(request.method === 'HEAD' ? undefined : 'Not Found');
}

function sendBadRequest(request, response) {
  response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
  response.end(request.method === 'HEAD' ? undefined : 'Bad Request');
}

createServer(async (request, response) => {
  const resolved = await resolveStaticRequest({
    url: request.url,
    host: request.headers.host,
    basePath: BASE_PATH,
    outDir,
    isFile,
  });

  if (resolved.kind === 'bad-request') {
    sendBadRequest(request, response);
    return;
  }

  if (resolved.kind === 'redirect') {
    response.writeHead(resolved.status, { location: resolved.location });
    response.end();
    return;
  }

  if (resolved.kind === 'not-found') {
    await sendNotFound(request, response);
    return;
  }

  const headers = { 'content-type': resolved.contentType };
  if (resolved.cacheControl) {
    headers['cache-control'] = resolved.cacheControl;
  }

  response.writeHead(resolved.status, headers);

  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  createReadStream(resolved.filePath).pipe(response);
}).listen(port, host, () => {
  console.log(`Static export on http://${host}:${port}${BASE_PATH}/`);
});
