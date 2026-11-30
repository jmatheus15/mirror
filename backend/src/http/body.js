import { BadRequestError, PayloadTooLargeError, UnsupportedMediaTypeError } from './errors.js';

export const BODY_LIMIT_BYTES = 10 * 1024;

export async function readJson(req, limit = BODY_LIMIT_BYTES) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
    throw new UnsupportedMediaTypeError();
  }
  if (Number(req.headers['content-length'] ?? 0) > limit) throw new PayloadTooLargeError();

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new PayloadTooLargeError();
    chunks.push(chunk);
  }

  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new BadRequestError('JSON inválido.');
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new BadRequestError('O corpo deve ser um objeto JSON.');
  }
  return data;
}
