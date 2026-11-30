import { readJson } from './http/body.js';
import { NotFoundError } from './http/errors.js';
import { RateLimiter } from './http/rate-limit.js';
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
  const authLimiter = new RateLimiter({ limit: authRateLimit, windowMs: FIFTEEN_MINUTES, now });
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
      apiLimiter.hit(`api:${ip}`);
      const match = router.match(req.method, url.pathname);
      if (!match) throw new NotFoundError('Rota não encontrada.');

      const [status, body, headers] = await match.handler(createContext(req, url, match.params, ip, auth));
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
  return req.socket.remoteAddress ?? 'unknown';
}

function createContext(req, url, params, ip, auth) {
  const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
  let user;
  return {
    params,
    query: url.searchParams,
    ip,
    token,
    json: (limit) => readJson(req, limit),
    user: () => (user ??= auth.authenticate(token)),
  };
}
