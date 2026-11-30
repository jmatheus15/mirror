import { HttpError } from './errors.js';

// Enviados em toda resposta, da API e dos arquivos estáticos (ADR 0010).
export const SECURITY_HEADERS = Object.freeze({
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  // Navegadores ignoram HSTS em HTTP puro (localhost); em produção com HTTPS ele força HTTPS por 1 ano.
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
});

export function sendJson(res, status, body, extraHeaders = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Cache-Control': 'no-store',
    ...(payload && { 'Content-Type': 'application/json; charset=utf-8' }),
    ...extraHeaders,
  });
  res.end(payload);
}

export function sendError(res, error) {
  if (error instanceof HttpError) {
    const headers = error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : {};
    const body = { error: error.message, ...(error.details && { details: error.details }) };
    return sendJson(res, error.status, body, headers);
  }
  // Erro inesperado: registra no servidor e nunca devolve detalhes ao cliente.
  console.error(error);
  sendJson(res, 500, { error: 'Erro interno do servidor.' });
}
