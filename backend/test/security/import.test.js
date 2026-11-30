// Importação: entrada grande e totalmente controlada pelo cliente (ADR 0021).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers.js';

const task = (extra = {}) => ({
  title: 't', effort: 'light', date: '2026-11-29', createdAt: 1, completedAt: null, deletedAt: null, habit: null, ...extra,
});
const file = (extra = {}) => ({ format: 'mirror-export', version: 1, habits: [], tasks: [task()], ...extra });

describe('segurança: importação', async () => {
  const app = await startApp();
  const importAs = (token, body, raw) => app.api('POST', '/api/me/import', { token, body, raw });
  const tasksIn = async (userId) => (await app.db.get('SELECT COUNT(*) AS n FROM tasks WHERE user_id = ?', [userId])).n;

  it('exige token', async () => {
    assert.equal((await importAs(undefined, file())).status, 401);
    assert.equal((await app.api('GET', '/api/me/export')).status, 401);
  });

  it('importar o arquivo de outra pessoa cria cópias novas e não toca na conta dela', async () => {
    const alice = await app.register();
    await app.api('POST', '/api/tasks', { token: alice.token, body: { title: 'da Alice', effort: 'light' } });
    const exported = (await app.api('GET', '/api/me/export', { token: alice.token })).body;
    const aliceIds = (await app.db.all('SELECT id FROM tasks WHERE user_id = ?', [alice.user.id])).map((r) => r.id);

    const bob = await app.register();
    assert.equal((await importAs(bob.token, exported)).status, 200);
    const bobIds = (await app.db.all('SELECT id FROM tasks WHERE user_id = ?', [bob.user.id])).map((r) => r.id);
    assert.equal(bobIds.length, 1);
    assert.ok(!aliceIds.includes(bobIds[0]), 'ids novos');
    assert.equal(await tasksIn(alice.user.id), 1);
  });

  it('mass assignment: campos extras no arquivo, no hábito ou na tarefa são recusados', async () => {
    const { token, user } = await app.register();
    for (const body of [
      file({ owner: 1 }),
      file({ tasks: [task({ user_id: 99 })] }),
      file({ tasks: [task({ id: 'x' })] }),
      file({ habits: [{ ref: 'h', title: 'h', effort: 'light', weekdays: [1], createdAt: 1, user_id: 99 }] }),
    ]) {
      assert.equal((await importAs(token, body)).status, 400, JSON.stringify(body).slice(0, 80));
    }
    assert.equal(await tasksIn(user.id), 0);
  });

  it('valida cada item e aponta qual falhou', async () => {
    const { token } = await app.register();
    const cases = [
      [file({ format: 'outro' }), /Dados inválidos/],
      [file({ version: 2 }), /Dados inválidos/],
      [file({ tasks: [task(), task({ date: '2999-01-01' })] }), /^tasks\[1\]/],
      [file({ tasks: [task({ date: '2026-02-31' })] }), /^tasks\[0\]/],
      [file({ tasks: [task({ effort: 'insana' })] }), /^tasks\[0\]/],
      [file({ tasks: [task({ createdAt: -5 })] }), /^tasks\[0\]/],
      [file({ tasks: [task({ completedAt: '2026' })] }), /^tasks\[0\]/],
      [file({ tasks: [null] }), /^tasks\[0\]/],
      [file({ tasks: [42] }), /^tasks\[0\]/],
      [file({ tasks: [task({ habit: 'nao-existe' })] }), /hábito "nao-existe" não existe/],
      [file({ habits: [{ ref: 'h', title: 'h', effort: 'light', weekdays: [9], createdAt: 1 }] }), /^habits\[0\]/],
    ];
    for (const [body, message] of cases) {
      const res = await importAs(token, body);
      assert.equal(res.status, 400, String(message));
      assert.match(res.body.error, message);
    }
  });

  it('tudo ou nada: um item inválido no meio não deixa nada gravado', async () => {
    const { token, user } = await app.register();
    const habit = { ref: 'h', title: 'h', effort: 'light', weekdays: [0], createdAt: 1 };
    // Duas tarefas do mesmo hábito no mesmo dia violariam o índice único no banco.
    const res = await importAs(token, file({ habits: [habit], tasks: [task({ habit: 'h' }), task({ habit: 'h' })] }));
    assert.equal(res.status, 400);
    assert.equal(await tasksIn(user.id), 0);
    assert.equal((await app.db.get('SELECT COUNT(*) AS n FROM habits WHERE user_id = ?', [user.id])).n, 0);
  });

  it('SQL injection e XSS nos títulos importados viram texto', async () => {
    const { token } = await app.register();
    const titles = ["'; DROP TABLE tasks; --", '<img src=x onerror=alert(1)>'];
    assert.equal((await importAs(token, file({ tasks: titles.map((title) => task({ title })) }))).status, 200);
    const { body } = await app.api('GET', '/api/tasks?date=2026-11-29', { token });
    assert.deepEqual(body.tasks.map((t) => t.title).sort(), [...titles].sort());
  });

  it('limites: arquivo acima de 2 MB é 413 e lista gigante é 400', async () => {
    const { token } = await app.register();
    const huge = JSON.stringify(file({ tasks: [task({ title: 'x'.repeat(120) })], padding: 'x'.repeat(2.1 * 1024 * 1024) }));
    assert.equal((await importAs(token, undefined, huge)).status, 413);
    const many = file({ tasks: Array.from({ length: 10_001 }, () => task()) });
    assert.equal((await importAs(token, many)).status, 400);
  });

  it('prototype pollution no arquivo não passa', async () => {
    const { token } = await app.register();
    const raw = '{"format":"mirror-export","version":1,"habits":[],"tasks":[{"__proto__":{"admin":true},"title":"t","effort":"light","date":"2026-11-29","createdAt":1,"completedAt":null,"deletedAt":null,"habit":null}]}';
    assert.equal((await importAs(token, undefined, raw)).status, 400);
    assert.equal({}.admin, undefined);
  });
});

describe('segurança: importação tem rate limit', async () => {
  const app = await startApp({ authRateLimit: 2 });

  it('a terceira importação em 15 min é 429', async () => {
    const { token } = await app.register();
    const body = { format: 'mirror-export', version: 1, habits: [], tasks: [] };
    const statuses = [];
    for (let i = 0; i < 3; i += 1) statuses.push((await app.api('POST', '/api/me/import', { token, body })).status);
    assert.deepEqual(statuses, [200, 200, 429]);
  });
});
