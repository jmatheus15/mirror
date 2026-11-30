import { readJson } from './http/body.js';
import { ForbiddenError, NotFoundError } from './http/errors.js';
import { SESSION_COOKIE, readCookie } from './http/cookies.js';
import { DbRateLimiter, RateLimiter } from './http/rate-limit.js';
import { sendError, sendJson } from './http/respond.js';
import { Router } from './http/router.js';
import { serveStatic } from './http/static.js';
import { createAuthService } from './modules/auth/service.js';
import { authRoutes } from './modules/auth/routes.js';
import { createTaskService } from './modules/tasks/service.js';
import { taskRoutes } from './modules/tasks/routes.js';
import { dashboardRoutes } from './modules/dashboard/routes.js';
import { historyRoutes } from './modules/history/routes.js';
import { createHabitService } from './modules/habits/service.js';
import { habitRoutes } from './modules/habits/routes.js';
import { createDataService } from './modules/data/service.js';
import { dataRoutes } from './modules/data/routes.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * Monta o app e devolve o handler de `http.createServer`.
 * Tudo o que muda entre produção e teste chega por parâmetro (banco, relógio, limites).
 */
export function createApp({ db, now = Date.now, staticDir, authRateLimit = 10, apiRateLimit = 300, trustProxy = false }) {
  const auth = createAuthService({ db, now });
  const habits = createHabitService({ db, now });
  const tasks = createTaskService({ db, now, habits });
  const data = createDataService({ db, now });
  // Login, senha e importação: limite no banco, compartilhado por todas as instâncias (ADR 0026).
  const authLimiter = new DbRateLimiter({ db, limit: authRateLimit, windowMs: FIFTEEN_MINUTES, now });
  const apiLimiter = new RateLimiter({ limit: apiRateLimit, windowMs: 60 * 1000, now });

  const router = new Router();
  router.get('/api/health', () => [200, { status: 'ok' }]);
  authRoutes(router, { auth, authLimiter });
  taskRoutes(router, { tasks });
  dashboardRoutes(router, { tasks });
  historyRoutes(router, { tasks });
  habitRoutes(router, { habits });
  dataRoutes(router, { data, tasks, authLimiter, now });

  return async function handle(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith('/api/')) {
        await serveStatic(req, res, staticDir, url.pathname);
        return;
      }

      const ip = clientIp(req, trustProxy);
      await apiLimiter.hit(`api:${ip}`);
      const match = router.match(req.method, url.pathname);
      if (!match) throw new NotFoundError('Rota não encontrada.');

      const ctx = createContext(req, url, match.params, ip, auth, trustProxy);
      const [status, body, headers] = await match.handler(ctx);
      sendJson(res, status, body, headers);
    } catch (error) {
      sendError(res, error);
    }
  };
}

/**
 * IP de quem fez a requisição, usado no rate limit (ADR 0017).
 * Atrás de um proxy (Render, Railway…) o socket mostra o IP do proxy; o IP real é o último
 * item de X-Forwarded-For, que o proxy acrescenta. Os itens anteriores vêm do cliente e são ignorados.
 */
export function clientIp(req, trustProxy) {
  if (trustProxy) {
    const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (forwarded.length) return forwarded.at(-1);
  }
  return req.socket?.remoteAddress ?? 'unknown';
}

const SAFE_METHODS = new Set(['GET', 'HEAD']);

/**
 * CSRF (ADR 0023): com sessão por cookie, toda escrita precisa vir de uma página do próprio site.
 * Navegadores enviam Origin em POST/PATCH/PUT/DELETE; sem ele, ou de outro site, é recusado.
 */
function assertSameOrigin(req) {
  const origin = req.headers.origin;
  let host;
  try {
    host = origin && new URL(origin).host;
  } catch {
    host = undefined;
  }
  if (!host || host !== req.headers.host) throw new ForbiddenError('Origem da requisição não permitida.');
}

function createContext(req, url, params, ip, auth, trustProxy) {
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  // Bearer (Postman, outros clientes) tem prioridade; o navegador usa o cookie HttpOnly.
  const token = bearer ?? readCookie(req, SESSION_COOKIE);
  const viaCookie = !bearer && token !== undefined;
  const secure = req.socket?.encrypted === true
    || (trustProxy && String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https');
  let user;
  return {
    params,
    query: url.searchParams,
    ip,
    token,
    secure,
    json: (limit) => readJson(req, limit),
    /** Usuário da sessão (promessa guardada: a mesma requisição só consulta o banco uma vez). */
    user: () => (user ??= (async () => {
      if (viaCookie && !SAFE_METHODS.has(req.method)) assertSameOrigin(req);
      return auth.authenticate(token);
    })()),
  };
}
