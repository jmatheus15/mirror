import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, startApp } from '../helpers.js';

describe('auth', async () => {
  const app = await startApp();

  it('GET /api/health responde ok', async () => {
    const res = await app.api('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  it('cadastro devolve token e usuário sem senha', async () => {
    const res = await app.api('POST', '/api/auth/register', {
      body: { name: 'Ana', email: 'Ana@Teste.com', password: 'senha-forte-123', timezone: 'America/Sao_Paulo' },
    });
    assert.equal(res.status, 201);
    assert.match(res.body.token, /^[A-Za-z0-9_-]{43}$/);
    assert.deepEqual(Object.keys(res.body.user).sort(), ['email', 'id', 'name', 'timezone']);
    assert.equal(res.body.user.email, 'ana@teste.com');
  });

  it('e-mail repetido (qualquer caixa) devolve 409', async () => {
    const { user } = await app.register();
    const res = await app.api('POST', '/api/auth/register', {
      body: { name: 'X', email: user.email.toUpperCase(), password: 'senha-forte-123', timezone: 'UTC' },
    });
    assert.equal(res.status, 409);
  });

  it('login, /api/me e logout', async () => {
    const { user, password } = await app.register();
    const login = await app.api('POST', '/api/auth/login', { body: { email: user.email, password } });
    assert.equal(login.status, 200);

    const me = await app.api('GET', '/api/me', { token: login.body.token });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, user.email);

    assert.equal((await app.api('POST', '/api/auth/logout', { token: login.body.token })).status, 204);
    assert.equal((await app.api('GET', '/api/me', { token: login.body.token })).status, 401);
  });

  it('sessão expira em 7 dias', async () => {
    const { token } = await app.register();
    app.advance(7 * DAY + 1);
    assert.equal((await app.api('GET', '/api/me', { token })).status, 401);
  });

  it('cadastro valida campos', async () => {
    const res = await app.api('POST', '/api/auth/register', {
      body: { name: '', email: 'nao-e-email', password: 'curta', timezone: 'Marte/Base' },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.details.fields).sort(), ['email', 'name', 'password', 'timezone']);
  });
});
