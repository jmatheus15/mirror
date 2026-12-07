import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ApiError, createApi } from '../js/core/api.js';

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
  it('sessão por cookie: envia credentials same-origin e nunca Authorization (ADR 0023)', async () => {
    const { fn, calls } = fakeFetch([{ body: { token: 'abc', user: { name: 'Ana' } } }, { body: { tasks: [] } }]);
    const api = createApi({ fetchFn: fn });

    assert.deepEqual(await api.login({ email: 'a@a.com', password: 'x' }), { name: 'Ana' });
    await api.tasks('pending');
    assert.equal(calls[1].url, '/api/tasks?status=pending');
    for (const call of calls) {
      assert.equal(call.credentials, 'same-origin');
      assert.equal(call.headers.Authorization, undefined);
    }
    assert.equal(calls[0].headers['Content-Type'], 'application/json');
  });

  it('regressão: o front não guarda token em lugar nenhum', () => {
    const source = readFileSync(new URL('../js/core/api.js', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /localStorage|sessionStorage|document\.cookie|Authorization/);
  });

  it('currentUser devolve o usuário ou null sem sessão; outros erros sobem', async () => {
    const { fn } = fakeFetch([{ body: { user: { name: 'Bia' } } }, { status: 401, body: { error: 'Não autenticado.' } }, { status: 500, body: {} }]);
    const api = createApi({ fetchFn: fn });
    assert.deepEqual(await api.currentUser(), { name: 'Bia' });
    assert.equal(await api.currentUser(), null);
    await assert.rejects(api.currentUser(), (error) => error instanceof ApiError && error.status === 500);
  });

  it('erro da API vira mensagem legível; falha de rede também', async () => {
    const { fn } = fakeFetch([{ status: 400, body: { error: 'Dados inválidos.', details: { fields: { title: 'x' } } } }]);
    const api = createApi({ fetchFn: fn });
    await assert.rejects(api.createTask({ title: '', effort: 'light' }), { message: 'Dados inválidos.', status: 400 });

    const offline = createApi({ fetchFn: async () => { throw new TypeError('rede'); } });
    await assert.rejects(offline.dashboard(), { message: 'Sem conexão com o servidor.', status: 0 });
  });

  it('id da tarefa é codificado na URL (sem path injection)', async () => {
    const { fn, calls } = fakeFetch([{ status: 204 }]);
    const api = createApi({ fetchFn: fn });
    await api.deleteTask('../../auth/logout?x=1');
    assert.equal(calls[0].url, '/api/tasks/..%2F..%2Fauth%2Flogout%3Fx%3D1');
  });

  it('perfil, senha, renomear, excluir conta e sair usam o método e o corpo certos', async () => {
    const { fn, calls } = fakeFetch([
      { body: { user: { name: 'Novo' } } },
      { status: 204 },
      { body: { id: 't1', title: 'B' } },
      { status: 204 },
      { status: 204 },
    ]);
    const api = createApi({ fetchFn: fn });

    assert.deepEqual(await api.updateProfile({ name: 'Novo' }), { name: 'Novo' });
    await api.changePassword('velha', 'nova-senha-123');
    await api.renameTask('t1', 'B');
    await api.deleteAccount('velha');
    await api.logout();

    const summary = calls.map((c) => [c.method, c.url, c.body && JSON.parse(c.body)]);
    assert.deepEqual(summary, [
      ['PATCH', '/api/me', { name: 'Novo' }],
      ['PUT', '/api/me/password', { currentPassword: 'velha', newPassword: 'nova-senha-123' }],
      ['PATCH', '/api/tasks/t1', { title: 'B' }],
      ['DELETE', '/api/me', { password: 'velha' }],
      ['POST', '/api/auth/logout', undefined],
    ]);
  });

  it('histórico e tarefas por data montam a query string com segurança', async () => {
    const { fn, calls } = fakeFetch([{ body: {} }, { body: {} }, { body: {} }]);
    const api = createApi({ fetchFn: fn });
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
    const api = createApi({ fetchFn: fn });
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
    const api = createApi({ fetchFn: fn });
    assert.deepEqual(await api.exportData(), { format: 'mirror-export' });
    await api.importData({ format: 'mirror-export', habits: [], tasks: [] });
    assert.deepEqual(calls.map((c) => [c.method, c.url]), [['GET', '/api/me/export'], ['POST', '/api/me/import']]);
    assert.deepEqual(JSON.parse(calls[1].body), { format: 'mirror-export', habits: [], tasks: [] });
  });
});
