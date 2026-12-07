// Ataques de injeção: SQL injection e XSS armazenado (OWASP A03).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers.js';

const SQL_PAYLOADS = [
  "' OR '1'='1",
  "'; DROP TABLE tasks; --",
  "1' UNION SELECT password_hash, email, 1, 1, 1, 1, 1, 1 FROM users --",
];
const XSS_PAYLOADS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
];

describe('segurança: injeção', async () => {
  const app = await startApp();
  const victim = await app.register();

  it('SQL injection no login não autentica', async () => {
    for (const payload of SQL_PAYLOADS) {
      const res = await app.api('POST', '/api/auth/login', { body: { email: `${payload}@x.com`, password: payload } });
      assert.ok([400, 401].includes(res.status), `status ${res.status} para ${payload}`);
      assert.equal(res.body.token, undefined);
    }
  });

  it('SQL injection no título é guardado como texto e não quebra o banco', async () => {
    const { token } = await app.register();
    for (const title of SQL_PAYLOADS) {
      const res = await app.api('POST', '/api/tasks', { token, body: { title, effort: 'light' } });
      assert.equal(res.status, 201);
      assert.equal(res.body.title, title);
    }
    const count = (await app.db.get('SELECT COUNT(*) AS n FROM tasks', [])).n;
    assert.ok(count >= SQL_PAYLOADS.length, 'tabela tasks continua existindo');
    // Os dados de outro usuário continuam intactos.
    assert.equal((await app.api('GET', '/api/me', { token: victim.token })).status, 200);
  });

  it('SQL injection no id da URL e na query string', async () => {
    const { token } = await app.register();
    for (const payload of SQL_PAYLOADS) {
      const id = encodeURIComponent(payload);
      assert.equal((await app.api('DELETE', `/api/tasks/${id}`, { token })).status, 404);
      assert.equal((await app.api('GET', `/api/tasks?status=${id}`, { token })).status, 400);
    }
  });

  it('SQL injection e XSS no título do hábito viram texto, também na tarefa gerada', async () => {
    const { token } = await app.register();
    for (const title of [...SQL_PAYLOADS, ...XSS_PAYLOADS]) {
      const res = await app.api('POST', '/api/habits', { token, body: { title, effort: 'light' } });
      assert.equal(res.body.title, title);
    }
    const titles = (await app.api('GET', '/api/tasks', { token })).body.tasks.map((t) => t.title);
    assert.deepEqual(titles.sort(), [...SQL_PAYLOADS, ...XSS_PAYLOADS].sort());
    assert.ok((await app.db.get('SELECT COUNT(*) AS n FROM habits', [])).n > 0, 'tabela habits continua existindo');
  });

  it('SQL injection nos filtros de data e período é recusado antes do banco', async () => {
    const { token } = await app.register();
    for (const payload of SQL_PAYLOADS) {
      const q = encodeURIComponent(payload);
      assert.equal((await app.api('GET', `/api/tasks?date=${q}`, { token })).status, 400);
      assert.equal((await app.api('GET', `/api/history?days=${q}`, { token })).status, 400);
    }
  });

  it('SQL injection no cadastro vira dado comum', async () => {
    const res = await app.api('POST', '/api/auth/register', {
      body: { name: SQL_PAYLOADS[1], email: `inj${Date.now()}@x.com`, password: 'senha-forte-123', timezone: 'UTC' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.name, SQL_PAYLOADS[1]);
    assert.ok((await app.db.get('SELECT COUNT(*) AS n FROM users', [])).n >= 2);
  });

  it('SQL injection e XSS no nome do perfil e no título editado viram texto', async () => {
    const { token } = await app.register();
    for (const payload of [...SQL_PAYLOADS, ...XSS_PAYLOADS]) {
      const profile = await app.api('PATCH', '/api/me', { token, body: { name: payload } });
      // Nome tem no máximo 60 caracteres: acima disso a validação recusa antes do banco.
      if (payload.length > 60) assert.equal(profile.status, 400);
      else assert.equal(profile.body.user.name, payload);
    }
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'x', effort: 'light' } });
    const renamed = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { title: SQL_PAYLOADS[1] } });
    assert.equal(renamed.body.title, SQL_PAYLOADS[1]);
    assert.ok((await app.db.get('SELECT COUNT(*) AS n FROM tasks', [])).n > 0, 'tabela tasks continua existindo');
  });

  it('XSS armazenado: a API devolve o texto cru, como JSON e com nosniff', async () => {
    const { token } = await app.register();
    for (const title of XSS_PAYLOADS) {
      const res = await app.api('POST', '/api/tasks', { token, body: { title, effort: 'light' } });
      assert.equal(res.body.title, title);
      assert.match(res.headers.get('content-type'), /^application\/json/);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    }
    // O escape acontece no front (frontend/test/security.test.js) e a CSP bloqueia scripts inline.
    const csp = (await app.api('GET', '/api/tasks', { token })).headers.get('content-security-policy');
    assert.match(csp, /script-src 'self'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  });

  it('SQL injection e XSS na descrição viram texto, em tarefas e hábitos', async () => {
    const { token } = await app.register();
    for (const description of [...SQL_PAYLOADS, ...XSS_PAYLOADS]) {
      const task = await app.api('POST', '/api/tasks', { token, body: { title: 't', effort: 'light', description } });
      assert.equal(task.body.description, description);
      const habit = await app.api('POST', '/api/habits', { token, body: { title: 'h', effort: 'light', weekdays: [0], description } });
      assert.equal(habit.body.description, description);
    }
    assert.ok((await app.db.get('SELECT COUNT(*) AS n FROM tasks', [])).n > 0, 'tabela tasks continua existindo');
  });
});
