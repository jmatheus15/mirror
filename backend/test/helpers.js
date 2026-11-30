import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db/database.js';

export const STATIC_FIXTURE = fileURLToPath(new URL('./fixtures/public', import.meta.url));
// 30/11/2026 às 12:00 em São Paulo.
export const NOON_SAO_PAULO = Date.parse('2026-11-30T15:00:00Z');
export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

let counter = 0;

/**
 * Sobe o app de verdade numa porta aleatória, com banco em memória e relógio controlado.
 * Fecha sozinho no fim do arquivo de teste.
 */
export async function startApp({ now = NOON_SAO_PAULO, authRateLimit = 1000, apiRateLimit = 100_000, trustProxy = false } = {}) {
  let clock = now;
  const db = await openDatabase();
  const handler = createApp({ db, now: () => clock, staticDir: STATIC_FIXTURE, authRateLimit, apiRateLimit, trustProxy });
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  // Fecha servidor e banco: conexão nativa do libsql aberta no fim do processo pode derrubá-lo (ADR 0026).
  after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  async function api(method, path, { token, body, raw, headers = {} } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...((body !== undefined || raw !== undefined) && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const text = await res.text();
    const isJson = res.headers.get('content-type')?.includes('application/json');
    return { status: res.status, headers: res.headers, text, body: isJson ? JSON.parse(text) : null };
  }

  async function register(overrides = {}) {
    counter += 1;
    const data = {
      name: `Pessoa ${counter}`,
      email: `pessoa${counter}-${Date.now()}@teste.com`,
      password: 'senha-forte-123',
      timezone: 'America/Sao_Paulo',
      ...overrides,
    };
    const res = await api('POST', '/api/auth/register', { body: data });
    if (res.status !== 201) throw new Error(`cadastro falhou: ${res.status} ${res.text}`);
    return { ...res.body, password: data.password };
  }

  return {
    api,
    base,
    db,
    register,
    advance: (ms) => { clock += ms; },
    setNow: (ms) => { clock = ms; },
  };
}
