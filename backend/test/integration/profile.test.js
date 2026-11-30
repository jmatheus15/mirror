import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, startApp } from '../helpers.js';

describe('perfil e conta', async () => {
  const app = await startApp();

  it('atualiza o nome', async () => {
    const { token } = await app.register({ name: 'Antigo' });
    const res = await app.api('PATCH', '/api/me', { token, body: { name: '  Novo Nome ' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, 'Novo Nome');
    assert.equal((await app.api('GET', '/api/dashboard', { token })).body.user.name, 'Novo Nome');
  });

  it('trocar o fuso muda o "hoje" das tarefas', async () => {
    const { token } = await app.register({ timezone: 'America/Sao_Paulo' });
    app.setNow(Date.parse('2026-12-01T01:00:00Z')); // 22h do dia 30 em SP; dia 1 em Tóquio
    try {
      assert.equal((await app.api('GET', '/api/tasks', { token })).body.date, '2026-11-30');
      const res = await app.api('PATCH', '/api/me', { token, body: { timezone: 'Asia/Tokyo' } });
      assert.equal(res.body.user.timezone, 'Asia/Tokyo');
      assert.equal((await app.api('GET', '/api/tasks', { token })).body.date, '2026-12-01');
    } finally {
      app.setNow(Date.parse('2026-11-30T15:00:00Z'));
    }
  });

  it('fuso só pode ser trocado uma vez a cada 24 horas', async () => {
    const { token } = await app.register({ timezone: 'UTC' });
    assert.equal((await app.api('PATCH', '/api/me', { token, body: { timezone: 'Europe/Lisbon' } })).status, 200);
    assert.equal((await app.api('PATCH', '/api/me', { token, body: { timezone: 'Asia/Tokyo' } })).status, 409);
    // Mandar o mesmo fuso de novo não é troca.
    assert.equal((await app.api('PATCH', '/api/me', { token, body: { timezone: 'Europe/Lisbon', name: 'X' } })).status, 200);
    app.advance(DAY);
    assert.equal((await app.api('PATCH', '/api/me', { token, body: { timezone: 'Asia/Tokyo' } })).status, 200);
    app.advance(-DAY);
  });

  it('PATCH /api/me valida e exige ao menos um campo', async () => {
    const { token } = await app.register();
    assert.equal((await app.api('PATCH', '/api/me', { token, body: {} })).status, 400);
    assert.equal((await app.api('PATCH', '/api/me', { token, body: { name: '' } })).status, 400);
    assert.equal((await app.api('PATCH', '/api/me', { token, body: { timezone: 'Lua/Base' } })).status, 400);
  });

  it('troca de senha: exige a atual, encerra outras sessões e mantém a atual', async () => {
    const { user, password, token } = await app.register();
    const other = (await app.api('POST', '/api/auth/login', { body: { email: user.email, password } })).body.token;

    const wrong = await app.api('PUT', '/api/me/password', { token, body: { currentPassword: 'errada', newPassword: 'nova-senha-123' } });
    assert.equal(wrong.status, 403);

    const ok = await app.api('PUT', '/api/me/password', { token, body: { currentPassword: password, newPassword: 'nova-senha-123' } });
    assert.equal(ok.status, 204);
    assert.equal((await app.api('GET', '/api/me', { token })).status, 200, 'sessão atual continua');
    assert.equal((await app.api('GET', '/api/me', { token: other })).status, 401, 'outra sessão encerrada');

    const oldLogin = await app.api('POST', '/api/auth/login', { body: { email: user.email, password } });
    const newLogin = await app.api('POST', '/api/auth/login', { body: { email: user.email, password: 'nova-senha-123' } });
    assert.equal(oldLogin.status, 401);
    assert.equal(newLogin.status, 200);
  });

  it('nova senha precisa ter de 8 a 128 caracteres', async () => {
    const { password, token } = await app.register();
    const res = await app.api('PUT', '/api/me/password', { token, body: { currentPassword: password, newPassword: 'curta' } });
    assert.equal(res.status, 400);
  });

  it('excluir conta: exige senha e apaga usuário, sessões e tarefas', async () => {
    const { user, password, token } = await app.register();
    await app.api('POST', '/api/tasks', { token, body: { title: 'x', effort: 'light' } });

    assert.equal((await app.api('DELETE', '/api/me', { token, body: { password: 'errada' } })).status, 403);
    assert.equal((await app.api('DELETE', '/api/me', { token, body: { password } })).status, 204);

    assert.equal((await app.api('GET', '/api/me', { token })).status, 401);
    const count = async (sql) => (await app.db.get(sql, [user.id])).n;
    assert.equal(await count('SELECT COUNT(*) AS n FROM users WHERE id = ?'), 0);
    assert.equal(await count('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?'), 0);
    assert.equal(await count('SELECT COUNT(*) AS n FROM tasks WHERE user_id = ?'), 0);

    // O e-mail fica livre para um cadastro novo.
    const again = await app.api('POST', '/api/auth/register', {
      body: { name: 'De novo', email: user.email, password: 'senha-forte-123', timezone: 'UTC' },
    });
    assert.equal(again.status, 201);
  });
});
