import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, startApp } from '../helpers.js';

describe('exportar e importar dados', async () => {
  const app = await startApp();

  /** Conta com 2 dias de uso: 1 hábito, tarefas concluídas, pendente e excluída. */
  async function seededAccount() {
    const account = await app.register();
    const { token } = account;
    await app.api('POST', '/api/habits', { token, body: { title: 'Ler', effort: 'light', weekdays: [1, 2] } });
    const { body: a } = await app.api('POST', '/api/tasks', { token, body: { title: 'Pesada', effort: 'heavy' } });
    await app.api('PATCH', `/api/tasks/${a.id}`, { token, body: { completed: true } });
    const { body: b } = await app.api('POST', '/api/tasks', { token, body: { title: 'Apagada', effort: 'light' } });
    await app.api('DELETE', `/api/tasks/${b.id}`, { token });
    app.advance(DAY);
    await app.api('GET', '/api/tasks', { token }); // gera a tarefa do hábito na terça
    return account;
  }

  it('exporta um JSON completo, como anexo, sem senha nem ids de usuário', async () => {
    const { token } = await seededAccount();
    try {
      const res = await app.api('GET', '/api/me/export', { token });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-disposition'), /attachment; filename="mirror-2026-12-01\.json"/);
      assert.equal(res.body.format, 'mirror-export');
      assert.equal(res.body.version, 1);
      assert.deepEqual(res.body.habits.map((h) => [h.title, h.weekdays]), [['Ler', [1, 2]]]);
      // 2 do dia 30 (uma excluída) + a do hábito no dia 1º. No dia 30 só houve escritas, sem leitura,
      // então o hábito não gerou tarefa naquele dia (ADR 0020).
      assert.equal(res.body.tasks.length, 3);
      assert.ok(res.body.tasks.some((t) => t.deletedAt !== null), 'excluídas vão junto (contam abandono)');
      assert.ok(!/password|token|user_id/.test(res.text));
    } finally {
      app.advance(-DAY);
    }
  });

  it('ida e volta: importar numa conta nova reproduz o painel', async () => {
    const { token } = await seededAccount();
    try {
      const file = (await app.api('GET', '/api/me/export', { token })).body;
      const before = (await app.api('GET', '/api/dashboard', { token })).body;

      const fresh = await app.register();
      const res = await app.api('POST', '/api/me/import', { token: fresh.token, body: file });
      assert.equal(res.status, 200);
      assert.deepEqual(res.body.imported, { habits: 1, tasks: 3 });

      const after = (await app.api('GET', '/api/dashboard', { token: fresh.token })).body;
      for (const key of ['progress', 'streak', 'statistics', 'week', 'today']) {
        assert.deepEqual(after[key], before[key], key);
      }
      // O hábito importado continua gerando e não duplica a tarefa de hoje.
      assert.equal((await app.api('GET', '/api/tasks', { token: fresh.token })).body.tasks.length, 1);
    } finally {
      app.advance(-DAY);
    }
  });

  it('importar recalcula o QUICK em vez de confiar no arquivo', async () => {
    const { token } = await app.register();
    const file = {
      format: 'mirror-export', version: 1, habits: [],
      tasks: [{ title: 'lenta', effort: 'heavy', date: '2026-11-29', createdAt: 0, completedAt: 999_999_999, quick: true, deletedAt: null, habit: null }],
    };
    await app.api('POST', '/api/me/import', { token, body: file });
    const { body } = await app.api('GET', '/api/dashboard', { token });
    assert.equal(body.progress.totalXp, 50, 'sem o dobro de XP');
    assert.equal(body.statistics.quickActions, 0);
  });

  it('só importa numa conta vazia', async () => {
    const { token } = await app.register();
    await app.api('POST', '/api/tasks', { token, body: { title: 'já tenho', effort: 'light' } });
    const res = await app.api('POST', '/api/me/import', { token, body: { format: 'mirror-export', version: 1, habits: [], tasks: [] } });
    assert.equal(res.status, 409);
  });

  it('exporta e importa horário e descrição', async () => {
    const { token } = await app.register();
    await app.api('POST', '/api/habits', { token, body: { title: 'Ler', effort: 'light', time: '21:00', description: 'Antes de dormir' } });
    await app.api('POST', '/api/tasks', { token, body: { title: 'Prova', effort: 'heavy', time: '08:00', description: 'Sala 12' } });
    const file = (await app.api('GET', '/api/me/export', { token })).body;
    assert.deepEqual([file.habits[0].time, file.habits[0].description], ['21:00', 'Antes de dormir']);

    const fresh = await app.register();
    assert.equal((await app.api('POST', '/api/me/import', { token: fresh.token, body: file })).status, 200);
    const tasks = (await app.api('GET', '/api/tasks', { token: fresh.token })).body.tasks;
    assert.deepEqual(tasks.map((t) => [t.title, t.time, t.description]), [['Prova', '08:00', 'Sala 12'], ['Ler', '21:00', 'Antes de dormir']]);
  });
});
