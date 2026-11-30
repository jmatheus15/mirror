import { requireAtLeastOne, validate } from '../../http/validate.js';
import { isValidTimeZone } from '../../domain/game.js';
import { clearSessionCookie, sessionCookie } from '../../http/cookies.js';
import { SESSION_TTL_MS } from './service.js';

// Regras de campo compartilhadas entre cadastro, login e perfil (DRY).
const NAME = { type: 'string', required: true, min: 1, max: 60 };
const EMAIL = { type: 'string', required: true, max: 254, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'e-mail inválido' };
const NEW_PASSWORD = { type: 'string', required: true, min: 8, max: 128, trim: false };
const ANY_PASSWORD = { type: 'string', required: true, min: 1, max: 128, trim: false };
const TIMEZONE = { type: 'string', required: true, max: 64, check: isValidTimeZone, message: 'fuso horário inválido' };

const registerSchema = { name: NAME, email: EMAIL, password: NEW_PASSWORD, timezone: TIMEZONE };
const loginSchema = { email: EMAIL, password: ANY_PASSWORD };
const profileSchema = { name: { ...NAME, required: false }, timezone: { ...TIMEZONE, required: false } };
const passwordSchema = { currentPassword: ANY_PASSWORD, newPassword: NEW_PASSWORD };
const deleteSchema = { password: ANY_PASSWORD };

const MAX_AGE_SECONDS = SESSION_TTL_MS / 1000;

// O navegador guarda a sessão no cookie HttpOnly; o token no corpo continua para clientes de API (ADR 0023).
const withCookie = (ctx, session) => ({ 'Set-Cookie': sessionCookie(session.token, { maxAgeSeconds: MAX_AGE_SECONDS, secure: ctx.secure }) });
const clearCookie = (ctx) => ({ 'Set-Cookie': clearSessionCookie({ secure: ctx.secure }) });

export function authRoutes(router, { auth, authLimiter }) {
  router.post('/api/auth/register', async (ctx) => {
    await authLimiter.hit(`register:${ctx.ip}`);
    const session = await auth.register(validate(await ctx.json(), registerSchema));
    return [201, session, withCookie(ctx, session)];
  });

  router.post('/api/auth/login', async (ctx) => {
    await authLimiter.hit(`login:${ctx.ip}`);
    const session = await auth.login(validate(await ctx.json(), loginSchema));
    return [200, session, withCookie(ctx, session)];
  });

  router.post('/api/auth/logout', async (ctx) => {
    await ctx.user();
    await auth.logout(ctx.token);
    return [204, undefined, clearCookie(ctx)];
  });

  router.get('/api/me', async (ctx) => [200, { user: await ctx.user() }]);

  router.patch('/api/me', async (ctx) => {
    const user = await ctx.user();
    const data = requireAtLeastOne(validate(await ctx.json(), profileSchema));
    return [200, { user: await auth.updateProfile(user, data) }];
  });

  // Pedem a senha atual: entram no rate limit como o login (força bruta na senha).
  router.put('/api/me/password', async (ctx) => {
    const user = await ctx.user();
    await authLimiter.hit(`password:${ctx.ip}`);
    await auth.changePassword(user, ctx.token, validate(await ctx.json(), passwordSchema));
    return [204];
  });

  router.delete('/api/me', async (ctx) => {
    const user = await ctx.user();
    await authLimiter.hit(`delete-account:${ctx.ip}`);
    await auth.deleteAccount(user, validate(await ctx.json(), deleteSchema));
    return [204, undefined, clearCookie(ctx)];
  });
}
