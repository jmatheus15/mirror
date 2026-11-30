import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, startApp } from '../helpers.js';

describe('histórico', async () => {
  const app = await startApp();

  async function taskOn(token, { title = 't', effort = 'light', complete = true } = {}) {
    const { body } = await app.api('POST', '/api/tasks', { token, body: { title, effort } });
    if (complete) await app.api('PATCH', `/api/tasks/${body.id}`, { token, body: { completed: true } });
    return body;
  }

  it('GET /api/history devolve 30 dias por padrão e aceita 7 e 90', async () => {
    const { token } = await app.register();
    const res = await app.api('GET', '/api/history', { token });
    assert.equal(res.status, 200);
    assert.equal(res.body.days.length, 30);
    assert.equal(res.body.to, '2026-11-30');
    assert.equal((await app.api('GET', '/api/history?days=7', { token })).body.days.length, 7);
    assert.equal((await app.api('GET', '/api/history?days=90', { token })).body.days.length, 90);
  });

  it('período inválido é 400', async () => {
    const { token } = await app.register();
    for (const days of ['0', '365', '-7', 'abc', '7;DROP TABLE tasks']) {
      assert.equal((await app.api('GET', `/api/history?days=${encodeURIComponent(days)}`, { token })).status, 400, days);
    }
  });

  it('reflete dias passados: sucesso, falha e XP', async () => {
    const { token } = await app.register();
    await taskOn(token, { effort: 'heavy' }); // dia 30: sucesso, 100 XP (QUICK)
    app.advance(DAY);
    await taskOn(token, { complete: false }); // dia 1º: em aberto
    try {
      const { body } = await app.api('GET', '/api/history?days=7', { token });
      assert.deepEqual(body.days.slice(-2).map((d) => [d.date, d.status, d.xp]), [
        ['2026-11-30', 'success', 100],
        ['2026-12-01', 'pending', 0],
      ]);
      assert.deepEqual(body.summary, { activeDays: 2, successDays: 1, averageFocus: 50, xp: 100 });
    } finally {
      app.advance(-DAY);
    }
  });

  it('GET /api/tasks?date= lista as tarefas de um dia passado', async () => {
    const { token } = await app.register();
    await taskOn(token, { title: 'Ontem feito' });
    app.advance(DAY);
    try {
      const past = await app.api('GET', '/api/tasks?date=2026-11-30', { token });
      assert.equal(past.status, 200);
      assert.equal(past.body.date, '2026-11-30');
      assert.deepEqual(past.body.tasks.map((t) => t.title), ['Ontem feito']);
      assert.equal((await app.api('GET', '/api/tasks', { token })).body.tasks.length, 0, 'hoje continua vazio');
    } finally {
      app.advance(-DAY);
    }
  });

  it('data inválida ou no futuro é 400', async () => {
    const { token } = await app.register();
    for (const date of ['2026-12-01', '2026-02-31', '2026-13-01', '30-11-2026', '', 'hoje']) {
      const res = await app.api('GET', `/api/tasks?date=${encodeURIComponent(date)}`, { token });
      assert.equal(res.status, 400, date);
    }
  });
});
