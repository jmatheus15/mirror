// Entrada serverless da Vercel (ADR 0026): rewrite, cabeçalhos e cliente remoto.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { SECURITY_HEADERS } from '../../src/http/respond.js';

process.env.DB_FILE = ':memory:'; // antes de a função abrir o banco
const { default: handler, originalUrl } = await import('../../../api/index.js');
const vercel = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8'));

describe('Vercel: vercel.json', () => {
  it('serve o front de frontend/ e manda /api/* para a função, levando o caminho', () => {
    assert.equal(vercel.outputDirectory, 'frontend');
    assert.deepEqual(vercel.rewrites, [{ source: '/api/:path*', destination: '/api?__route=:path*' }]);
  });

  it('DRY: os cabeçalhos de segurança são exatamente os do servidor', () => {
    const fromVercel = Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value]));
    assert.equal(vercel.headers[0].source, '/(.*)');
    assert.deepEqual(fromVercel, { ...SECURITY_HEADERS });
  });
});

describe('Vercel: caminho original depois do rewrite', () => {
  it('reconstrói /api/<rota> e mantém a query', () => {
    assert.equal(originalUrl('/api?__route=tasks&status=pending'), '/api/tasks?status=pending');
    assert.equal(originalUrl('/api?__route=tasks%2Fabc-123'), '/api/tasks/abc-123');
    assert.equal(originalUrl('/api?__route=me/export'), '/api/me/export');
  });

  it('sem __route (Vercel já entregou o caminho original) não muda nada', () => {
    assert.equal(originalUrl('/api/tasks?status=all'), '/api/tasks?status=all');
  });

  it('__route não escapa de /api: só vira rota da API, que o roteador valida', () => {
    assert.match(originalUrl('/api?__route=../../etc/passwd'), /^\/api\//);
  });
});

describe('Vercel: a função de ponta a ponta', async () => {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  after(() => new Promise((resolve) => server.close(resolve)));

  it('cadastro e tarefas pelo formato do rewrite, com cookie Secure (Vercel = HTTPS)', async () => {
    const register = await fetch(`${base}/api?__route=auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https', 'X-Forwarded-For': '203.0.113.5' },
      body: JSON.stringify({ name: 'V', email: `v${Date.now()}@t.com`, password: 'senha-forte-123', timezone: 'UTC' }),
    });
    assert.equal(register.status, 201);
    assert.match(register.headers.get('set-cookie'), /HttpOnly; SameSite=Strict; Secure/);
    const { token } = await register.json();

    const list = await fetch(`${base}/api?__route=tasks&status=pending`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(list.status, 200);
    assert.deepEqual((await list.json()).tasks, []);
    assert.equal(list.headers.get('x-frame-options'), 'DENY');
  });

  it('rota inexistente continua 404', async () => {
    assert.equal((await fetch(`${base}/api?__route=nao-existe`)).status, 404);
  });
});

describe('Vercel: cliente remoto do Turso', () => {
  it('o cliente só HTTP (@libsql/client/web) carrega sem módulo nativo', async () => {
    const { createClient } = await import('@libsql/client/web');
    const client = createClient({ url: 'libsql://exemplo.invalid', authToken: 'x' });
    assert.equal(typeof client.execute, 'function');
    client.close();
  });
});
