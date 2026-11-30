import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { MethodNotAllowedError, NotFoundError } from './errors.js';
import { SECURITY_HEADERS } from './respond.js';

// Só estas extensões são servidas; qualquer outra responde 404.
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

export async function serveStatic(req, res, rootDir, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new MethodNotAllowedError();
  if (!rootDir) throw new NotFoundError();

  let relative;
  try {
    relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  } catch {
    throw new NotFoundError();
  }

  // Path traversal: o arquivo final precisa continuar dentro de rootDir.
  const root = path.resolve(rootDir);
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep)) throw new NotFoundError();

  const type = CONTENT_TYPES[path.extname(file).toLowerCase()];
  if (!type) throw new NotFoundError();

  let body;
  try {
    body = await readFile(file);
  } catch {
    throw new NotFoundError();
  }
  res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : body);
}
