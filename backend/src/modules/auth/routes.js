import { requireAtLeastOne, validate } from '../../http/validate.js';
import { isValidTimeZone } from '../../domain/game.js';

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

  router.patch('/api/me', async (ctx) => {
    const user = ctx.user();
    const data = requireAtLeastOne(validate(await ctx.json(), profileSchema));
    return [200, { user: auth.updateProfile(user, data) }];
  });

  // Pedem a senha atual: entram no rate limit como o login (força bruta na senha).
  router.put('/api/me/password', async (ctx) => {
    const user = ctx.user();
    authLimiter.hit(`password:${ctx.ip}`);
    await auth.changePassword(user, ctx.token, validate(await ctx.json(), passwordSchema));
    return [204];
  });

  router.delete('/api/me', async (ctx) => {
    const user = ctx.user();
    authLimiter.hit(`delete-account:${ctx.ip}`);
    await auth.deleteAccount(user, validate(await ctx.json(), deleteSchema));
    return [204];
  });
}
