// Autenticação quebrada e controle de acesso / IDOR (OWASP A01 e A07).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers.js';

const PROTECTED = [
  ['GET', '/api/me'],
  ['PATCH', '/api/me'],
  ['PUT', '/api/me/password'],
  ['DELETE', '/api/me'],
  ['GET', '/api/dashboard'],
  ['GET', '/api/tasks'],
  ['GET', '/api/tasks?date=2026-11-29'],
  ['GET', '/api/history'],
  ['GET', '/api/habits'],
  ['POST', '/api/habits'],
  ['DELETE', '/api/habits/00000000-0000-4000-8000-000000000000'],
  ['POST', '/api/tasks'],
  ['PATCH', '/api/tasks/00000000-0000-4000-8000-000000000000'],
  ['DELETE', '/api/tasks/00000000-0000-4000-8000-000000000000'],
  ['POST', '/api/auth/logout'],
];

describe('segurança: autenticação e controle de acesso', async () => {
  const app = await startApp();

  it('toda rota protegida exige token (401)', async () => {
    for (const [method, path] of PROTECTED) {
      const res = await app.api(method, path, { body: ['POST', 'PATCH', 'PUT'].includes(method) ? {} : undefined });
      assert.equal(res.status, 401, `${method} ${path}`);
    }
  });

  it('token inválido, malformado ou em outro esquema é recusado', async () => {
    const { token } = await app.register();
    const attempts = [
      { Authorization: 'Bearer token-inventado-123' },
      { Authorization: `Bearer ${token}x` },
      { Authorization: `Basic ${token}` },
      { Authorization: token },
      { Authorization: "Bearer ' OR '1'='1" },
    ];
    for (const headers of attempts) {
      assert.equal((await app.api('GET', '/api/me', { headers })).status, 401, JSON.stringify(headers));
    }
  });

  it('o banco não guarda o token em texto', async () => {
    const { token } = await app.register();
    const leaked = (await app.db.get('SELECT COUNT(*) AS n FROM sessions WHERE token_hash = ?', [token])).n;
    assert.equal(leaked, 0);
  });

  it('IDOR: um usuário não lê, altera nem apaga tarefa de outro', async () => {
    const alice = await app.register();
    const bob = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token: alice.token, body: { title: 'da Alice', effort: 'heavy' } });

    const patch = await app.api('PATCH', `/api/tasks/${task.id}`, { token: bob.token, body: { completed: true } });
    const del = await app.api('DELETE', `/api/tasks/${task.id}`, { token: bob.token });
    assert.equal(patch.status, 404);
    assert.equal(del.status, 404);
    assert.equal(patch.body.error, 'Tarefa não encontrada.');

    const bobTasks = (await app.api('GET', '/api/tasks', { token: bob.token })).body.tasks;
    assert.equal(bobTasks.length, 0);

    const aliceTasks = (await app.api('GET', '/api/tasks', { token: alice.token })).body.tasks;
    assert.equal(aliceTasks[0].completed, false, 'tarefa da Alice continua intacta');
  });

  it('IDOR: um usuário não renomeia tarefa de outro', async () => {
    const alice = await app.register();
    const bob = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token: alice.token, body: { title: 'original', effort: 'light' } });
    const res = await app.api('PATCH', `/api/tasks/${task.id}`, { token: bob.token, body: { title: 'invadido' } });
    assert.equal(res.status, 404);
    assert.equal((await app.api('GET', '/api/tasks', { token: alice.token })).body.tasks[0].title, 'original');
  });

  it('histórico e tarefas por data mostram só as tarefas do próprio usuário', async () => {
    const alice = await app.register();
    const bob = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token: alice.token, body: { title: 'segredo da Alice', effort: 'heavy' } });
    await app.api('PATCH', `/api/tasks/${task.id}`, { token: alice.token, body: { completed: true } });

    const byDate = await app.api('GET', '/api/tasks?date=2026-11-30', { token: bob.token });
    assert.equal(byDate.body.tasks.length, 0);
    const history = await app.api('GET', '/api/history?days=7', { token: bob.token });
    assert.deepEqual(history.body.summary, { activeDays: 0, successDays: 0, averageFocus: 0, xp: 0 });
    assert.ok(!history.text.includes('segredo da Alice'));
  });

  it('IDOR: hábitos de um usuário não aparecem, não geram tarefas e não são apagados por outro', async () => {
    const alice = await app.register();
    const bob = await app.register();
    const { body: habit } = await app.api('POST', '/api/habits', { token: alice.token, body: { title: 'da Alice', effort: 'light' } });

    assert.equal((await app.api('GET', '/api/habits', { token: bob.token })).body.habits.length, 0);
    assert.equal((await app.api('GET', '/api/tasks', { token: bob.token })).body.tasks.length, 0);
    assert.equal((await app.api('DELETE', `/api/habits/${habit.id}`, { token: bob.token })).status, 404);
    assert.equal((await app.api('GET', '/api/habits', { token: alice.token })).body.habits.length, 1);
  });

  it('tarefas de dias passados continuam só leitura', async () => {
    const { token } = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'antiga', effort: 'light' } });
    app.advance(24 * 60 * 60 * 1000);
    try {
      assert.equal((await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { title: 'mudada' } })).status, 409);
      assert.equal((await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed: true } })).status, 409);
    } finally {
      app.advance(-24 * 60 * 60 * 1000);
    }
  });

  it('token roubado não basta para trocar senha nem excluir a conta', async () => {
    const { token, user } = await app.register();
    const change = await app.api('PUT', '/api/me/password', { token, body: { currentPassword: 'chute', newPassword: 'senha-do-atacante' } });
    const remove = await app.api('DELETE', '/api/me', { token, body: { password: 'chute' } });
    assert.equal(change.status, 403);
    assert.equal(remove.status, 403);
    assert.equal((await app.db.get('SELECT COUNT(*) AS n FROM users WHERE id = ?', [user.id])).n, 1);
  });

  it('excluir a conta de um usuário não afeta os outros', async () => {
    const alice = await app.register();
    const bob = await app.register();
    await app.api('POST', '/api/tasks', { token: bob.token, body: { title: 'do Bob', effort: 'light' } });
    await app.api('DELETE', '/api/me', { token: alice.token, body: { password: alice.password } });
    assert.equal((await app.api('GET', '/api/tasks', { token: bob.token })).body.tasks.length, 1);
  });

  it('logout invalida só aquela sessão', async () => {
    const { user, password, token: first } = await app.register();
    const second = (await app.api('POST', '/api/auth/login', { body: { email: user.email, password } })).body.token;
    await app.api('POST', '/api/auth/logout', { token: first });
    assert.equal((await app.api('GET', '/api/me', { token: first })).status, 401);
    assert.equal((await app.api('GET', '/api/me', { token: second })).status, 200);
  });
});
