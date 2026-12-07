import { randomUUID } from 'node:crypto';
import { ConflictError, NotFoundError } from '../../http/errors.js';
import { EFFORTS, dateInTimeZone, earnedXp, isQuick } from '../../domain/game.js';

const COLUMNS = `id, title, effort, date, created_at AS createdAt, completed_at AS completedAt,
  quick, deleted_at AS deletedAt, habit_id AS habitId, time, description`;

const SQL = {
  insert: 'INSERT INTO tasks (id, user_id, title, effort, date, created_at, time, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  // OR IGNORE + índice único (habit_id, date): gerar de novo não duplica, nem com requisições simultâneas.
  insertFromHabit: `INSERT OR IGNORE INTO tasks (id, user_id, title, effort, date, created_at, habit_id, time, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  // Com horário primeiro, em ordem de horário; sem horário depois, na ordem de criação.
  listByDate: `SELECT ${COLUMNS} FROM tasks WHERE user_id = ? AND date = ? AND deleted_at IS NULL
    ORDER BY time IS NULL, time, created_at, rowid`,
  listAll: `SELECT ${COLUMNS} FROM tasks WHERE user_id = ?`,
  findOwn: `SELECT ${COLUMNS} FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  updateCompletion: 'UPDATE tasks SET completed_at = ?, quick = ? WHERE id = ? AND user_id = ?',
  updateTitle: 'UPDATE tasks SET title = ? WHERE id = ? AND user_id = ?',
  softDelete: 'UPDATE tasks SET deleted_at = ? WHERE id = ? AND user_id = ?',
};

const toPublic = (row) => ({
  id: row.id,
  title: row.title,
  effort: row.effort,
  date: row.date,
  createdAt: row.createdAt,
  completedAt: row.completedAt,
  completed: row.completedAt != null,
  quick: row.quick === 1,
  xp: EFFORTS[row.effort].xp,
  earnedXp: earnedXp(row),
  habitId: row.habitId,
  time: row.time,
  description: row.description,
});

/** `habits` (opcional) fornece dueOn(user, date): os hábitos que geram tarefa naquele dia. */
export function createTaskService({ db, now, habits }) {
  const today = (user) => dateInTimeZone(now(), user.timezone);

  /**
   * Cria as tarefas de hoje vindas de hábitos, na primeira leitura do dia (ADR 0020).
   * Dias em que a pessoa não abriu o app não ganham tarefas (nem falhas) retroativas.
   */
  async function ensureHabitTasks(user) {
    if (!habits) return;
    const date = today(user);
    const due = await habits.dueOn(user, date);
    if (!due.length) return;
    await db.batch(due.map((habit) => [
      SQL.insertFromHabit, [randomUUID(), user.id, habit.title, habit.effort, date, now(), habit.id, habit.time, habit.description],
    ]));
  }

  // Tarefa de outro usuário ou inexistente: mesma resposta 404 (não revela que existe).
  async function findOrFail(user, id) {
    const row = await db.get(SQL.findOwn, [id, user.id]);
    if (!row) throw new NotFoundError('Tarefa não encontrada.');
    return row;
  }

  return {
    today,

    /** Tarefas de um dia (hoje por padrão). Dias passados servem ao histórico e são só leitura. */
    async list(user, status = 'all', date = today(user)) {
      if (date === today(user)) await ensureHabitTasks(user);
      const rows = (await db.all(SQL.listByDate, [user.id, date])).map(toPublic);
      if (status === 'pending') return rows.filter((t) => !t.completed);
      if (status === 'completed') return rows.filter((t) => t.completed);
      return rows;
    },

    async create(user, { title, effort, time = null, description = null }) {
      const id = randomUUID();
      await db.run(SQL.insert, [id, user.id, title, effort, today(user), now(), time, description || null]);
      return toPublic(await db.get(SQL.findOwn, [id, user.id]));
    },

    /** Altera título e/ou conclusão de uma tarefa de hoje. */
    async update(user, id, { title, completed }) {
      const row = await findOrFail(user, id);
      if (row.date !== today(user)) throw new ConflictError('Só é possível alterar tarefas de hoje.');
      const changes = [];
      if (title !== undefined) changes.push([SQL.updateTitle, [title, id, user.id]]);
      if (completed !== undefined) {
        const completedAt = completed ? (row.completedAt ?? now()) : null;
        const quick = completed && isQuick(row.createdAt, completedAt) ? 1 : 0;
        changes.push([SQL.updateCompletion, [completedAt, quick, id, user.id]]);
      }
      await db.batch(changes);
      return toPublic(await db.get(SQL.findOwn, [id, user.id]));
    },

    async remove(user, id) {
      await findOrFail(user, id);
      await db.run(SQL.softDelete, [now(), id, user.id]);
    },

    /** Todas as tarefas, inclusive excluídas, no formato do domínio. */
    async allTasks(user) {
      await ensureHabitTasks(user);
      return (await db.all(SQL.listAll, [user.id])).map((row) => ({ ...row, quick: row.quick === 1 }));
    },
  };
}
