import { validate } from '../../http/validate.js';
import { isValidTimeZone } from '../../domain/game.js';

const EMAIL = { type: 'string', required: true, max: 254, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'e-mail inválido' };

const registerSchema = {
  name: { type: 'string', required: true, min: 1, max: 60 },
  email: EMAIL,
  password: { type: 'string', required: true, min: 8, max: 128, trim: false },
  timezone: { type: 'string', required: true, max: 64, check: isValidTimeZone, message: 'fuso horário inválido' },
};

const loginSchema = {
  email: EMAIL,
  password: { type: 'string', required: true, min: 1, max: 128, trim: false },
};

export function authRoutes(router, { auth, authLimiter }) {
  router.post('/api/auth/register', async (ctx) => {
    authLimiter.hit(`register:${ctx.ip}`);
    const data = validate(await ctx.json(), registerSchema);
    return [201, await auth.register(data)];
  });

  router.post('/api/auth/login', async (ctx) => {
    authLimiter.hit(`login:${ctx.ip}`);
    const data = validate(await ctx.json(), loginSchema);
    return [200, await auth.login(data)];
  });

  router.post('/api/auth/logout', (ctx) => {
    ctx.user();
    auth.logout(ctx.token);
    return [204];
  });

  router.get('/api/me', (ctx) => [200, { user: ctx.user() }]);
}
