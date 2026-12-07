import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, HOUR, startApp } from '../helpers.js';

describe('tarefas', async () => {
  const app = await startApp();

  it('cria tarefa com data de hoje no fuso do usuário', async () => {
    const { token } = await app.register();
    const res = await app.api('POST', '/api/tasks', { token, body: { title: '  Estudar JS  ', effort: 'medium' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.title, 'Estudar JS');
    assert.equal(res.body.date, '2026-11-30');
    assert.equal(res.body.completed, false);
    assert.equal(res.body.xp, 25);
    assert.match(res.body.id, /^[0-9a-f-]{36}$/);
  });

  it('dificuldade é obrigatória e precisa ser válida', async () => {
    const { token } = await app.register();
    assert.equal((await app.api('POST', '/api/tasks', { token, body: { title: 'x' } })).status, 400);
    assert.equal((await app.api('POST', '/api/tasks', { token, body: { title: 'x', effort: 'extrema' } })).status, 400);
  });

  it('concluir em até 1h vale QUICK (2× XP); desmarcar devolve o XP', async () => {
    const { token } = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'Rápida', effort: 'medium' } });

    const done = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed: true } });
    assert.equal(done.status, 200);
    assert.equal(done.body.quick, true);
    assert.equal(done.body.earnedXp, 50);

    const undone = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed: false } });
    assert.equal(undone.body.completed, false);
    assert.equal(undone.body.quick, false);
    assert.equal(undone.body.earnedXp, 0);
  });

  it('concluir depois de 1h não é QUICK', async () => {
    const { token } = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'Lenta', effort: 'light' } });
    app.advance(HOUR + 1);
    const done = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed: true } });
    assert.equal(done.body.quick, false);
    assert.equal(done.body.earnedXp, 10);
    app.advance(-(HOUR + 1));
  });

  it('lista só as tarefas de hoje e filtra por status', async () => {
    const { token } = await app.register();
    const a = (await app.api('POST', '/api/tasks', { token, body: { title: 'A', effort: 'light' } })).body;
    await app.api('POST', '/api/tasks', { token, body: { title: 'B', effort: 'light' } });
    await app.api('PATCH', `/api/tasks/${a.id}`, { token, body: { completed: true } });

    const all = await app.api('GET', '/api/tasks', { token });
    assert.equal(all.body.date, '2026-11-30');
    assert.deepEqual(all.body.tasks.map((t) => t.title), ['A', 'B']);
    assert.deepEqual((await app.api('GET', '/api/tasks?status=pending', { token })).body.tasks.map((t) => t.title), ['B']);
    assert.deepEqual((await app.api('GET', '/api/tasks?status=completed', { token })).body.tasks.map((t) => t.title), ['A']);
    assert.equal((await app.api('GET', '/api/tasks?status=qualquer', { token })).status, 400);
  });

  it('tarefa de ontem não pode ser alterada e some da lista', async () => {
    const { token } = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'Ontem', effort: 'light' } });
    app.advance(DAY);
    assert.equal((await app.api('GET', '/api/tasks', { token })).body.tasks.length, 0);
    const res = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed: true } });
    assert.equal(res.status, 409);
    app.advance(-DAY);
  });

  it('editar o título mantém conclusão e XP', async () => {
    const { token } = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'Antigo', effort: 'heavy' } });
    await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { completed: true } });

    const res = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { title: '  Novo título ' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.title, 'Novo título');
    assert.equal(res.body.completed, true);
    assert.equal(res.body.earnedXp, 100);
  });

  it('título e conclusão na mesma chamada; corpo vazio ou título vazio é 400', async () => {
    const { token } = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'A', effort: 'light' } });
    const both = await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { title: 'B', completed: true } });
    assert.equal(both.body.title, 'B');
    assert.equal(both.body.completed, true);
    assert.equal((await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: {} })).status, 400);
    assert.equal((await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { title: '   ' } })).status, 400);
    assert.equal((await app.api('PATCH', `/api/tasks/${task.id}`, { token, body: { title: 'x'.repeat(121) } })).status, 400);
  });

  it('excluir: 204, some da lista e 404 na segunda vez', async () => {
    const { token } = await app.register();
    const { body: task } = await app.api('POST', '/api/tasks', { token, body: { title: 'Apagar', effort: 'heavy' } });
    assert.equal((await app.api('DELETE', `/api/tasks/${task.id}`, { token })).status, 204);
    assert.equal((await app.api('GET', '/api/tasks', { token })).body.tasks.length, 0);
    assert.equal((await app.api('DELETE', `/api/tasks/${task.id}`, { token })).status, 404);
  });

  it('horário e descrição são opcionais e as tarefas com horário vêm primeiro, em ordem', async () => {
    const { token } = await app.register();
    const create = (body) => app.api('POST', '/api/tasks', { token, body: { effort: 'light', ...body } });
    const plain = await create({ title: 'Sem horário' });
    assert.equal(plain.body.time, null);
    assert.equal(plain.body.description, null);
    await create({ title: 'Tarde', time: '15:30', description: '  Revisar o capítulo 3  ' });
    await create({ title: 'Manhã', time: '07:00', description: '' });
    const tasks = (await app.api('GET', '/api/tasks', { token })).body.tasks;
    assert.deepEqual(tasks.map((t) => t.title), ['Manhã', 'Tarde', 'Sem horário']);
    assert.equal(tasks[1].description, 'Revisar o capítulo 3');
    assert.equal(tasks[0].description, null, 'descrição vazia vira null');
  });

  it('horário fora de HH:MM e descrição longa demais dão 400', async () => {
    const { token } = await app.register();
    for (const extra of [{ time: '25:00' }, { time: '7:30' }, { time: '07:30:00' }, { time: 730 }, { description: 'x'.repeat(501) }, { description: 5 }]) {
      const res = await app.api('POST', '/api/tasks', { token, body: { title: 'x', effort: 'light', ...extra } });
      assert.equal(res.status, 400, JSON.stringify(extra));
    }
  });
});
