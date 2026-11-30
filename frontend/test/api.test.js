import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApi } from '../js/core/api.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

/** fetch falso que registra as chamadas e responde com a fila `replies`. */
function fakeFetch(replies) {
  const calls = [];
  const fn = async (url, options) => {
    calls.push({ url, ...options });
    const { status = 200, body = null } = replies.shift() ?? {};
    return {
      status,
      ok: status >= 200 && status < 300,
      json: async () => (body === null ? Promise.reject(new Error('sem corpo')) : body),
    };
  };
  return { fn, calls };
}

describe('cliente da API', () => {
  it('login guarda o token e as próximas chamadas usam Bearer', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch([{ body: { token: 'abc', user: { name: 'Ana' } } }, { body: { tasks: [] } }]);
    const api = createApi({ fetchFn: fn, storage });

    assert.deepEqual(await api.login({ email: 'a@a.com', password: 'x' }), { name: 'Ana' });
    assert.equal(api.hasSession(), true);
    await api.tasks('pending');
    assert.equal(calls[1].url, '/api/tasks?status=pending');
    assert.equal(calls[1].headers.Authorization, 'Bearer abc');
    assert.equal(calls[0].headers['Content-Type'], 'application/json');
  });

  it('401 apaga o token e lança ApiError', async () => {
    const storage = memoryStorage();
    storage.setItem('mirror.token', 'velho');
    const { fn } = fakeFetch([{ status: 401, body: { error: 'Não autenticado.' } }]);
    const api = createApi({ fetchFn: fn, storage });
    await assert.rejects(api.dashboard(), (error) => error instanceof ApiError && error.status === 401);
    assert.equal(api.hasSession(), false);
  });

  it('erro da API vira mensagem legível; falha de rede também', async () => {
    const storage = memoryStorage();
    const { fn } = fakeFetch([{ status: 400, body: { error: 'Dados inválidos.', details: { fields: { title: 'x' } } } }]);
    const api = createApi({ fetchFn: fn, storage });
    await assert.rejects(api.createTask('', 'light'), { message: 'Dados inválidos.', status: 400 });

    const offline = createApi({ fetchFn: async () => { throw new TypeError('rede'); }, storage });
    await assert.rejects(offline.dashboard(), { message: 'Sem conexão com o servidor.', status: 0 });
  });

  it('id da tarefa é codificado na URL (sem path injection)', async () => {
    const { fn, calls } = fakeFetch([{ status: 204 }]);
    const api = createApi({ fetchFn: fn, storage: memoryStorage() });
    await api.deleteTask('../../auth/logout?x=1');
    assert.equal(calls[0].url, '/api/tasks/..%2F..%2Fauth%2Flogout%3Fx%3D1');
  });

  it('perfil, senha, renomear e excluir conta usam o método e o corpo certos', async () => {
    const storage = memoryStorage();
    storage.setItem('mirror.token', 'abc');
    const { fn, calls } = fakeFetch([
      { body: { user: { name: 'Novo' } } },
      { status: 204 },
      { body: { id: 't1', title: 'B' } },
      { status: 204 },
    ]);
    const api = createApi({ fetchFn: fn, storage });

    assert.deepEqual(await api.updateProfile({ name: 'Novo' }), { name: 'Novo' });
    await api.changePassword('velha', 'nova-senha-123');
    await api.renameTask('t1', 'B');
    await api.deleteAccount('velha');

    const summary = calls.map((c) => [c.method, c.url, c.body && JSON.parse(c.body)]);
    assert.deepEqual(summary, [
      ['PATCH', '/api/me', { name: 'Novo' }],
      ['PUT', '/api/me/password', { currentPassword: 'velha', newPassword: 'nova-senha-123' }],
      ['PATCH', '/api/tasks/t1', { title: 'B' }],
      ['DELETE', '/api/me', { password: 'velha' }],
    ]);
    assert.equal(api.hasSession(), false, 'excluir a conta apaga o token');
  });

  it('histórico e tarefas por data montam a query string com segurança', async () => {
    const { fn, calls } = fakeFetch([{ body: {} }, { body: {} }, { body: {} }]);
    const api = createApi({ fetchFn: fn, storage: memoryStorage() });
    await api.history(7);
    await api.tasks('all', '2026-11-29');
    await api.tasks('all', '2026-11-29&status=x');
    assert.deepEqual(calls.map((c) => c.url), [
      '/api/history?days=7',
      '/api/tasks?status=all&date=2026-11-29',
      '/api/tasks?status=all&date=2026-11-29%26status%3Dx',
    ]);
  });

  it('hábitos: listar, criar só com os campos permitidos e excluir com id codificado', async () => {
    const { fn, calls } = fakeFetch([{ body: { habits: [] } }, { status: 201, body: {} }, { status: 204 }]);
    const api = createApi({ fetchFn: fn, storage: memoryStorage() });
    await api.habits();
    await api.createHabit({ title: 'Ler', effort: 'light', weekdays: [1], extra: 'ignorado' });
    await api.deleteHabit('a/b');
    assert.deepEqual(calls.map((c) => [c.method, c.url, c.body && JSON.parse(c.body)]), [
      ['GET', '/api/habits', undefined],
      ['POST', '/api/habits', { title: 'Ler', effort: 'light', weekdays: [1] }],
      ['DELETE', '/api/habits/a%2Fb', undefined],
    ]);
  });

  it('exportar e importar usam as rotas certas', async () => {
    const { fn, calls } = fakeFetch([{ body: { format: 'mirror-export' } }, { body: { imported: {} } }]);
    const api = createApi({ fetchFn: fn, storage: memoryStorage() });
    assert.deepEqual(await api.exportData(), { format: 'mirror-export' });
    await api.importData({ format: 'mirror-export', habits: [], tasks: [] });
    assert.deepEqual(calls.map((c) => [c.method, c.url]), [['GET', '/api/me/export'], ['POST', '/api/me/import']]);
    assert.deepEqual(JSON.parse(calls[1].body), { format: 'mirror-export', habits: [], tasks: [] });
  });

  it('logout apaga o token mesmo se a API falhar', async () => {
    const storage = memoryStorage();
    storage.setItem('mirror.token', 'abc');
    const api = createApi({ fetchFn: async () => { throw new TypeError('rede'); }, storage });
    await assert.rejects(api.logout());
    assert.equal(api.hasSession(), false);
  });
});
