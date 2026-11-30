// Sessão por cookie HttpOnly e proteção CSRF (ADR 0023).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers.js';

describe('segurança: sessão por cookie', async () => {
  const app = await startApp();
  const origin = app.base; // a página do próprio site
  const host = new URL(app.base).host;

  async function loginCookie() {
    const { user, password } = await app.register();
    const res = await app.api('POST', '/api/auth/login', { body: { email: user.email, password } });
    return { setCookie: res.headers.get('set-cookie'), cookie: res.headers.get('set-cookie').split(';')[0] };
  }

  it('login e cadastro definem cookie HttpOnly, SameSite=Strict, só em /api e com validade de 7 dias', async () => {
    const { setCookie } = await loginCookie();
    assert.match(setCookie, /^mirror_session=[A-Za-z0-9_-]{43};/);
    for (const part of ['HttpOnly', 'SameSite=Strict', 'Path=/api', 'Max-Age=604800']) {
      assert.ok(setCookie.includes(part), part);
    }
    assert.ok(!setCookie.includes('Secure'), 'em HTTP local não marca Secure (o navegador recusaria)');
    const reg = await app.api('POST', '/api/auth/register', {
      body: { name: 'C', email: `c${Date.now()}@t.com`, password: 'senha-forte-123', timezone: 'UTC' },
    });
    assert.match(reg.headers.get('set-cookie'), /HttpOnly/);
  });

  it('o cookie autentica leituras sem precisar de Origin', async () => {
    const { cookie } = await loginCookie();
    assert.equal((await app.api('GET', '/api/me', { headers: { Cookie: cookie } })).status, 200);
  });

  it('CSRF: escrita com cookie vinda de outro site, sem Origin ou com Origin inválido é 403', async () => {
    const { cookie } = await loginCookie();
    const write = (headers) => app.api('POST', '/api/tasks', { headers: { Cookie: cookie, ...headers }, body: { title: 't', effort: 'light' } });
    assert.equal((await write({ Origin: 'https://site-malicioso.com' })).status, 403);
    assert.equal((await write({})).status, 403);
    assert.equal((await write({ Origin: 'null' })).status, 403);
    assert.equal((await write({ Origin: `http://${host}.malicioso.com` })).status, 403);
    assert.equal((await write({ Origin: origin })).status, 201, 'a própria página pode escrever');
  });

  it('CSRF também protege excluir, editar e sair', async () => {
    const { cookie } = await loginCookie();
    const evil = { Cookie: cookie, Origin: 'https://site-malicioso.com' };
    assert.equal((await app.api('DELETE', '/api/me', { headers: evil, body: { password: 'x' } })).status, 403);
    assert.equal((await app.api('PATCH', '/api/me', { headers: evil, body: { name: 'hack' } })).status, 403);
    assert.equal((await app.api('POST', '/api/auth/logout', { headers: evil })).status, 403);
  });

  it('Bearer continua funcionando sem Origin (Postman e outros clientes)', async () => {
    const { token } = await app.register();
    const res = await app.api('POST', '/api/tasks', { token, body: { title: 't', effort: 'light' } });
    assert.equal(res.status, 201);
  });

  it('sair e excluir a conta apagam o cookie; cookie antigo deixa de valer', async () => {
    const { cookie } = await loginCookie();
    const out = await app.api('POST', '/api/auth/logout', { headers: { Cookie: cookie, Origin: origin } });
    assert.equal(out.status, 204);
    assert.match(out.headers.get('set-cookie'), /^mirror_session=; Max-Age=0;/);
    assert.equal((await app.api('GET', '/api/me', { headers: { Cookie: cookie } })).status, 401);

    const { user, password } = await app.register();
    const login = await app.api('POST', '/api/auth/login', { body: { email: user.email, password } });
    const second = login.headers.get('set-cookie').split(';')[0];
    const del = await app.api('DELETE', '/api/me', { headers: { Cookie: second, Origin: origin }, body: { password } });
    assert.equal(del.status, 204);
    assert.match(del.headers.get('set-cookie'), /Max-Age=0/);
  });

  it('cookie inventado ou malformado é 401', async () => {
    for (const cookie of ['mirror_session=inventado', 'mirror_session=', 'outro=1', 'mirror_session=a;b=c']) {
      assert.equal((await app.api('GET', '/api/me', { headers: { Cookie: cookie } })).status, 401, cookie);
    }
  });
});

describe('segurança: cookie Secure atrás de proxy HTTPS', async () => {
  const app = await startApp({ trustProxy: true });

  it('marca Secure quando o proxy informa HTTPS', async () => {
    const { user, password } = await app.register();
    const res = await app.api('POST', '/api/auth/login', {
      headers: { 'X-Forwarded-Proto': 'https', 'X-Forwarded-For': '203.0.113.9' },
      body: { email: user.email, password },
    });
    assert.match(res.headers.get('set-cookie'), /; Secure/);
  });
});
