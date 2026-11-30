// Cookie de sessão (ADR 0023): HttpOnly (JavaScript não lê), SameSite=Strict e só para /api.

export const SESSION_COOKIE = 'mirror_session';

const base = (secure) => `Path=/api; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;

export const sessionCookie = (token, { maxAgeSeconds, secure }) =>
  `${SESSION_COOKIE}=${token}; Max-Age=${maxAgeSeconds}; ${base(secure)}`;

export const clearSessionCookie = ({ secure }) => `${SESSION_COOKIE}=; Max-Age=0; ${base(secure)}`;

/** Valor de um cookie da requisição (ou undefined). */
export function readCookie(req, name) {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=') || undefined;
  }
  return undefined;
}
