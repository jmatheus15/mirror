// Autenticação quebrada e controle de acesso / IDOR (OWASP A01 e A07).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers.js';

const PROTECTED = [
  ['GET', '/api/me'],
  ['GET', '/api/dashboard'],
  ['GET', '/api/tasks'],
  ['POST', '/api/tasks'],
  ['PATCH', '/api/tasks/00000000-0000-4000-8000-000000000000'],
  ['DELETE', '/api/tasks/00000000-0000-4000-8000-000000000000'],
  ['POST', '/api/auth/logout'],
];

describe('segurança: autenticação e controle de acesso', async () => {
  const app = await startApp();

  it('toda rota protegida exige token (401)', async () => {
    for (const [method, path] of PROTECTED) {
      const res = await app.api(method, path, { body: method === 'POST' || method === 'PATCH' ? {} : undefined });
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
    const leaked = app.db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE token_hash = ?').get(token).n;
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

  it('logout invalida só aquela sessão', async () => {
    const { user, password, token: first } = await app.register();
    const second = (await app.api('POST', '/api/auth/login', { body: { email: user.email, password } })).body.token;
    await app.api('POST', '/api/auth/logout', { token: first });
    assert.equal((await app.api('GET', '/api/me', { token: first })).status, 401);
    assert.equal((await app.api('GET', '/api/me', { token: second })).status, 200);
  });
});
