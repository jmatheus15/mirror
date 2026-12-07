import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, startApp } from '../helpers.js';

// 30/11/2026 é segunda-feira (1); 1º/12 é terça (2).
describe('hábitos', async () => {
  const app = await startApp();
  const createHabit = (token, body) => app.api('POST', '/api/habits', { token, body });
  const todayTasks = async (token) => (await app.api('GET', '/api/tasks', { token })).body.tasks;

  it('cria, lista e informa o XP das dificuldades', async () => {
    const { token } = await app.register();
    const res = await createHabit(token, { title: '  Ler 10 páginas ', effort: 'light', weekdays: [5, 1, 3, 1] });
    assert.equal(res.status, 201);
    assert.equal(res.body.title, 'Ler 10 páginas');
    assert.deepEqual(res.body.weekdays, [1, 3, 5], 'ordenados e sem repetição');

    const list = await app.api('GET', '/api/habits', { token });
    assert.deepEqual(list.body.habits.map((h) => h.title), ['Ler 10 páginas']);
    assert.deepEqual(list.body.efforts, { light: 10, medium: 25, heavy: 50 });
  });

  it('sem weekdays, o hábito vale para todos os dias', async () => {
    const { token } = await app.register();
    const res = await createHabit(token, { title: 'Água', effort: 'light' });
    assert.deepEqual(res.body.weekdays, [0, 1, 2, 3, 4, 5, 6]);
  });

  it('gera a tarefa de hoje uma única vez, ligada ao hábito', async () => {
    const { token } = await app.register();
    const { body: habit } = await createHabit(token, { title: 'Meditar', effort: 'medium', weekdays: [1] });
    const first = await todayTasks(token);
    const second = await todayTasks(token);
    assert.equal(first.length, 1);
    assert.equal(second.length, 1, 'ler de novo não duplica');
    assert.equal(first[0].habitId, habit.id);
    assert.equal(first[0].title, 'Meditar');
    assert.equal(first[0].xp, 25);
  });

  it('não gera em dia fora da lista e gera de novo no próximo dia certo', async () => {
    const { token, user, password } = await app.register();
    await createHabit(token, { title: 'Treino', effort: 'heavy', weekdays: [1] }); // só segunda
    assert.equal((await todayTasks(token)).length, 1);
    app.advance(DAY); // terça
    try {
      assert.equal((await todayTasks(token)).length, 0);
      app.advance(6 * DAY); // próxima segunda: a sessão de 7 dias expirou, entra de novo
      const login = await app.api('POST', '/api/auth/login', { body: { email: user.email, password } });
      const tasks = await todayTasks(login.body.token);
      assert.equal(tasks.length, 1);
      assert.equal(tasks[0].date, '2026-12-07');
    } finally {
      app.advance(-7 * DAY);
    }
  });

  it('o painel também gera e conta a tarefa do hábito', async () => {
    const { token } = await app.register();
    await createHabit(token, { title: 'Alongar', effort: 'light' });
    const { body } = await app.api('GET', '/api/dashboard', { token });
    assert.equal(body.today.total, 1);
  });

  it('excluir a tarefa de hoje não faz o hábito recriá-la', async () => {
    const { token } = await app.register();
    await createHabit(token, { title: 'Inglês', effort: 'medium' });
    const [task] = await todayTasks(token);
    await app.api('DELETE', `/api/tasks/${task.id}`, { token });
    assert.equal((await todayTasks(token)).length, 0);
  });

  it('excluir o hábito para de gerar, mas mantém as tarefas já criadas', async () => {
    const { token } = await app.register();
    const { body: habit } = await createHabit(token, { title: 'Diário', effort: 'light' });
    const [task] = await todayTasks(token);
    assert.equal((await app.api('DELETE', `/api/habits/${habit.id}`, { token })).status, 204);

    const [kept] = await todayTasks(token);
    assert.equal(kept.id, task.id);
    assert.equal(kept.habitId, null);
    app.advance(DAY);
    try {
      assert.equal((await todayTasks(token)).length, 0);
    } finally {
      app.advance(-DAY);
    }
    assert.equal((await app.api('DELETE', `/api/habits/${habit.id}`, { token })).status, 404);
  });

  it('dias sem abrir o app não ganham tarefas nem falhas retroativas', async () => {
    const { token } = await app.register();
    await createHabit(token, { title: 'Correr', effort: 'heavy' });
    await todayTasks(token); // gera hoje (dia 30)
    app.advance(3 * DAY); // volta só no dia 3
    try {
      const { body } = await app.api('GET', '/api/history?days=7', { token });
      const statuses = Object.fromEntries(body.days.map((d) => [d.date, d.status]));
      assert.equal(statuses['2026-12-01'], 'empty');
      assert.equal(statuses['2026-12-02'], 'empty');
      assert.equal(statuses['2026-12-03'], 'pending');
    } finally {
      app.advance(-3 * DAY);
    }
  });

  it('valida campos e limita a 20 hábitos', async () => {
    const { token } = await app.register();
    for (const body of [
      { title: '', effort: 'light' },
      { title: 'x', effort: 'insana' },
      { title: 'x', effort: 'light', weekdays: [] },
      { title: 'x', effort: 'light', weekdays: [7] },
      { title: 'x', effort: 'light', weekdays: [-1] },
      { title: 'x', effort: 'light', weekdays: [1.5] },
      { title: 'x', effort: 'light', weekdays: ['1'] },
      { title: 'x', effort: 'light', weekdays: '1234' },
    ]) {
      assert.equal((await createHabit(token, body)).status, 400, JSON.stringify(body));
    }
    for (let i = 0; i < 20; i += 1) await createHabit(token, { title: `h${i}`, effort: 'light', weekdays: [0] });
    assert.equal((await createHabit(token, { title: 'h20', effort: 'light' })).status, 409);
  });

  it('horário e descrição do hábito vão para a tarefa gerada', async () => {
    const { token } = await app.register();
    const res = await createHabit(token, { title: 'Correr', effort: 'heavy', time: '06:30', description: '5 km no parque' });
    assert.equal(res.status, 201);
    assert.equal(res.body.time, '06:30');
    assert.equal(res.body.description, '5 km no parque');
    const [task] = await todayTasks(token);
    assert.equal(task.time, '06:30');
    assert.equal(task.description, '5 km no parque');
    assert.equal((await createHabit(token, { title: 'x', effort: 'light', time: '24:00' })).status, 400);
  });
});
