import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, startApp } from '../helpers.js';

describe('painel', async () => {
  const app = await startApp();

  async function createAndComplete(token, effort = 'heavy') {
    const { body } = await app.api('POST', '/api/tasks', { token, body: { title: 't', effort } });
    await app.api('PATCH', `/api/tasks/${body.id}`, { token, body: { completed: true } });
    return body;
  }

  it('painel vazio de um usuário novo', async () => {
    const { token } = await app.register({ name: 'Bia' });
    const res = await app.api('GET', '/api/dashboard', { token });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, 'Bia');
    assert.equal(res.body.date, '2026-11-30');
    assert.deepEqual(res.body.efforts, { light: 10, medium: 25, heavy: 50 });
    assert.deepEqual(res.body.today, { total: 0, completed: 0, pending: 0, focus: 0, resistance: 100, impact: 0, cycle: 'idle' });
    assert.deepEqual(res.body.progress, { totalXp: 0, level: 1, xpInLevel: 0, xpForNext: 150 });
    assert.equal(res.body.week.length, 7);
    assert.deepEqual(res.body.statistics, { quickActions: 0, goalsReached: 0, abandoned: 0 });
  });

  it('fluxo de 3 dias: streak, metas, nível e semana', async () => {
    const { token } = await app.register();
    for (let day = 0; day < 3; day += 1) {
      await createAndComplete(token); // 50 × 2 (QUICK) = 100 XP por dia
      if (day < 2) app.advance(DAY);
    }
    const { body } = await app.api('GET', '/api/dashboard', { token });
    assert.equal(body.streak, 3);
    assert.equal(body.statistics.goalsReached, 3);
    assert.equal(body.statistics.quickActions, 3);
    assert.deepEqual(body.progress, { totalXp: 300, level: 2, xpInLevel: 150, xpForNext: 300 });
    assert.deepEqual(body.week.slice(-3).map((d) => d.status), ['success', 'success', 'success']);
    assert.equal(body.achievements.find((a) => a.code === '02').unlocked, true);
    app.advance(-2 * DAY);
  });

  it('regressão: desmarcar desce de nível', async () => {
    const { token } = await app.register();
    const a = await createAndComplete(token); // 100
    await createAndComplete(token); // 200 → nível 2
    assert.equal((await app.api('GET', '/api/dashboard', { token })).body.progress.level, 2);
    await app.api('PATCH', `/api/tasks/${a.id}`, { token, body: { completed: false } });
    assert.equal((await app.api('GET', '/api/dashboard', { token })).body.progress.level, 1);
  });

  it('excluir pendente conta como abandono', async () => {
    const { token } = await app.register();
    const { body } = await app.api('POST', '/api/tasks', { token, body: { title: 'x', effort: 'light' } });
    await app.api('DELETE', `/api/tasks/${body.id}`, { token });
    assert.equal((await app.api('GET', '/api/dashboard', { token })).body.statistics.abandoned, 1);
  });

  it('ciclo parcial e concluído', async () => {
    const { token } = await app.register();
    await createAndComplete(token);
    await app.api('POST', '/api/tasks', { token, body: { title: 'aberta', effort: 'light' } });
    const { body } = await app.api('GET', '/api/dashboard', { token });
    assert.equal(body.today.cycle, 'active');
    assert.equal(body.today.focus, 50);
    assert.equal(body.week.at(-1).status, 'pending');
  });
});
