// Força bruta, enumeração, senha fraca, mass assignment e entradas malformadas.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers.js';

describe('segurança: força bruta e enumeração', async () => {
  const app = await startApp({ authRateLimit: 3 });

  it('rate limit no login devolve 429 com Retry-After', async () => {
    const body = { email: 'alvo@teste.com', password: 'chute-errado' };
    const statuses = [];
    for (let i = 0; i < 5; i += 1) statuses.push((await app.api('POST', '/api/auth/login', { body })).status);
    assert.deepEqual(statuses, [401, 401, 401, 429, 429]);
    const res = await app.api('POST', '/api/auth/login', { body });
    assert.ok(Number(res.headers.get('retry-after')) > 0);
  });
});

describe('segurança: força bruta na senha atual', async () => {
  const app = await startApp({ authRateLimit: 2 });

  it('troca de senha e exclusão de conta têm rate limit', async () => {
    const { token } = await app.register();
    const change = () => app.api('PUT', '/api/me/password', { token, body: { currentPassword: 'chute', newPassword: 'nova-senha-123' } });
    const remove = () => app.api('DELETE', '/api/me', { token, body: { password: 'chute' } });
    assert.deepEqual([(await change()).status, (await change()).status, (await change()).status], [403, 403, 429]);
    assert.deepEqual([(await remove()).status, (await remove()).status, (await remove()).status], [403, 403, 429]);
  });
});

describe('segurança: rate limit atrás de proxy', async () => {
  const body = { email: 'alvo@teste.com', password: 'chute-errado' };
  const login = (app, forwardedFor) =>
    app.api('POST', '/api/auth/login', { body, headers: forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {} });

  it('sem TRUST_PROXY, X-Forwarded-For forjado não burla o limite', async () => {
    const app = await startApp({ authRateLimit: 2 });
    const statuses = [];
    for (let i = 0; i < 4; i += 1) statuses.push((await login(app, `10.0.0.${i}`)).status);
    assert.deepEqual(statuses, [401, 401, 429, 429]);
  });

  it('com TRUST_PROXY, cada cliente real tem o próprio limite', async () => {
    const app = await startApp({ authRateLimit: 2, trustProxy: true });
    assert.equal((await login(app, '203.0.113.1')).status, 401);
    assert.equal((await login(app, '203.0.113.1')).status, 401);
    assert.equal((await login(app, '203.0.113.1')).status, 429);
    assert.equal((await login(app, '203.0.113.2')).status, 401, 'outro cliente não é bloqueado');
  });

  it('com TRUST_PROXY, itens forjados antes do IP do proxy são ignorados', async () => {
    const app = await startApp({ authRateLimit: 2, trustProxy: true });
    const statuses = [];
    // O atacante varia o primeiro item; o proxy sempre acrescenta o IP real no fim.
    for (let i = 0; i < 4; i += 1) statuses.push((await login(app, `1.2.3.${i}, 198.51.100.7`)).status);
    assert.deepEqual(statuses, [401, 401, 429, 429]);
  });
});

describe('segurança: enumeração de usuários', async () => {
  const app = await startApp();

  it('e-mail inexistente e senha errada têm a mesma resposta', async () => {
    const { user } = await app.register();
    const wrongPassword = await app.api('POST', '/api/auth/login', { body: { email: user.email, password: 'errada-123' } });
    const unknownEmail = await app.api('POST', '/api/auth/login', { body: { email: 'ninguem@teste.com', password: 'errada-123' } });
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.deepEqual(wrongPassword.body, unknownEmail.body);
  });
});

describe('segurança: senhas', async () => {
  const app = await startApp();

  it('recusa senha curta ou gigante', async () => {
    for (const password of ['1234567', 'a'.repeat(129)]) {
      const res = await app.api('POST', '/api/auth/register', {
        body: { name: 'X', email: `s${password.length}@teste.com`, password, timezone: 'UTC' },
      });
      assert.equal(res.status, 400);
    }
  });

  it('senha nunca é guardada nem devolvida em texto', async () => {
    const { user, password } = await app.register();
    const row = (await app.db.get('SELECT password_hash FROM users WHERE email = ?', [user.email]));
    assert.match(row.password_hash, /^scrypt\$/);
    assert.ok(!row.password_hash.includes(password));
    assert.equal(JSON.stringify(user).includes('password'), false);
  });
});

describe('segurança: mass assignment', async () => {
  const app = await startApp();

  it('não aceita campos que o cliente não pode definir', async () => {
    const { token } = await app.register();
    const attempts = [
      { title: 't', effort: 'light', completed: true },
      { title: 't', effort: 'light', xp: 9999 },
      { title: 't', effort: 'light', user_id: 1 },
      { title: 't', effort: 'light', date: '2020-01-01' },
      { title: 't', effort: 'light', quick: true },
    ];
    for (const body of attempts) {
      const res = await app.api('POST', '/api/tasks', { token, body });
      assert.equal(res.status, 400, JSON.stringify(body));
    }
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 't', effort: 'light' } });
    const patch = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed: true, title: 'novo', effort: 'heavy' } });
    assert.equal(patch.status, 400);
  });

  it('perfil não deixa trocar e-mail, id, senha ou papel', async () => {
    const { token } = await app.register();
    for (const body of [{ email: 'outro@x.com' }, { id: 1 }, { password: 'nova-senha-123' }, { role: 'admin' }, { name: 'ok', timezone_changed_at: 0 }]) {
      assert.equal((await app.api('PATCH', '/api/me', { token, body })).status, 400, JSON.stringify(body));
    }
  });

  it('hábito não aceita dono, id ou data definidos pelo cliente', async () => {
    const { token } = await app.register();
    for (const extra of [{ user_id: 1 }, { id: 'x' }, { created_at: 0 }, { date: '2020-01-01' }]) {
      const res = await app.api('POST', '/api/habits', { token, body: { title: 'h', effort: 'light', ...extra } });
      assert.equal(res.status, 400, JSON.stringify(extra));
    }
  });

  it('cadastro não aceita campos extras (ex.: papel de admin)', async () => {
    const res = await app.api('POST', '/api/auth/register', {
      body: { name: 'X', email: 'adm@teste.com', password: 'senha-forte-123', timezone: 'UTC', role: 'admin' },
    });
    assert.equal(res.status, 400);
  });
});

describe('segurança: entradas malformadas', async () => {
  const app = await startApp();
  const { token } = await app.register();

  it('payload acima de 10 KB devolve 413', async () => {
    const res = await app.api('POST', '/api/tasks', { token, body: { title: 'x'.repeat(20_000), effort: 'light' } });
    assert.equal(res.status, 413);
  });

  it('JSON malformado devolve 400 sem stack trace', async () => {
    const res = await app.api('POST', '/api/tasks', { token, raw: '{"title": "x", ' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'JSON inválido.' });
  });

  it('corpo que não é objeto (array, número, null) devolve 400', async () => {
    for (const raw of ['[]', '42', 'null', '"texto"']) {
      assert.equal((await app.api('POST', '/api/tasks', { token, raw })).status, 400, raw);
    }
  });

  it('Content-Type diferente de JSON devolve 415', async () => {
    const res = await app.api('POST', '/api/tasks', {
      token,
      headers: { 'Content-Type': 'text/plain' },
      raw: 'title=x&effort=light',
    });
    assert.equal(res.status, 415);
  });

  it('prototype pollution é recusado e não contamina o servidor', async () => {
    for (const raw of [
      '{"title":"x","effort":"light","__proto__":{"admin":true}}',
      '{"title":"x","effort":"light","constructor":{"prototype":{"admin":true}}}',
    ]) {
      assert.equal((await app.api('POST', '/api/tasks', { token, raw })).status, 400);
    }
    assert.equal({}.admin, undefined);
  });

  it('tipos errados são recusados', async () => {
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 't', effort: 'light' } });
    for (const completed of ['true', 1, null, {}]) {
      const res = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed } });
      assert.equal(res.status, 400, JSON.stringify(completed));
    }
  });
});
