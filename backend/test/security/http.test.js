// Headers de segurança, clickjacking, CORS, path traversal, métodos e vazamento de erros.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { startApp } from '../helpers.js';

/** Requisição sem normalizar o caminho (fetch removeria os "../"). */
function rawGet(base, path) {
  const { hostname, port } = new URL(base);
  return new Promise((resolve, reject) => {
    const req = request({ hostname, port, path, method: 'GET' }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

const REQUIRED_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
};

describe('segurança: HTTP', async () => {
  const app = await startApp();

  it('headers de segurança na API, no front e nos erros', async () => {
    for (const path of ['/api/health', '/', '/api/nao-existe', '/nao-existe.html']) {
      const res = await app.api('GET', path);
      for (const [name, value] of Object.entries(REQUIRED_HEADERS)) {
        assert.equal(res.headers.get(name), value, `${name} em ${path}`);
      }
      assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
      // Nenhum host externo: fontes e estilos só do próprio site (ADR 0024).
      assert.doesNotMatch(res.headers.get('content-security-policy'), /https?:|data:/);
      assert.equal(res.headers.get('x-powered-by'), null);
    }
  });

  it('respostas da API não ficam em cache', async () => {
    assert.equal((await app.api('GET', '/api/health')).headers.get('cache-control'), 'no-store');
  });

  it('CORS: nenhuma origem externa é liberada', async () => {
    const res = await app.api('GET', '/api/health', { headers: { Origin: 'https://site-malicioso.com' } });
    assert.equal(res.headers.get('access-control-allow-origin'), null);
    const preflight = await app.api('OPTIONS', '/api/tasks', {
      headers: { Origin: 'https://site-malicioso.com', 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal(preflight.status, 405);
    assert.equal(preflight.headers.get('access-control-allow-origin'), null);
  });

  it('path traversal não sai da pasta do front', async () => {
    const attempts = [
      '/../secret.json',
      '/%2e%2e/secret.json',
      '/%2e%2e%2fsecret.json',
      '/..%2fsecret.json',
      '/..%5csecret.json',
      '/%2e%2e%5c%2e%2e%5cpackage.json',
      '/....//secret.json',
      '/index.html%00.json',
    ];
    for (const path of attempts) {
      const res = await rawGet(app.base, path);
      assert.equal(res.status, 404, path);
      assert.ok(!res.body.includes('nao-deveria-vazar'), `vazou em ${path}`);
    }
  });

  it('front é servido e extensões desconhecidas não', async () => {
    assert.equal((await app.api('GET', '/')).status, 200);
    assert.equal((await rawGet(app.base, '/helpers.js')).status, 404);
  });

  it('métodos não permitidos devolvem 405', async () => {
    assert.equal((await app.api('PUT', '/api/tasks')).status, 405);
    assert.equal((await app.api('DELETE', '/api/health')).status, 405);
    assert.equal((await app.api('POST', '/index.html')).status, 405);
  });

  it('erros não vazam stack trace nem caminhos do servidor', async () => {
    const responses = [
      await app.api('GET', '/api/nao-existe'),
      await app.api('POST', '/api/tasks', { raw: '{' }),
      await app.api('GET', '/api/tasks/%E0%A4%A'),
    ];
    for (const res of responses) {
      assert.doesNotMatch(res.text, /at \w+ \(|node:internal|[A-Z]:\\|\/src\//);
    }
  });
});
