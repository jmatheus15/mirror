import { randomUUID } from 'node:crypto';
import { ConflictError, NotFoundError } from '../../http/errors.js';
import { weekdayOf } from '../../domain/game.js';

export const MAX_HABITS = 20;

const SQL = {
  listOwn: 'SELECT id, title, effort, weekdays, created_at AS createdAt FROM habits WHERE user_id = ? ORDER BY created_at, rowid',
  countOwn: 'SELECT COUNT(*) AS n FROM habits WHERE user_id = ?',
  findOwn: 'SELECT id, title, effort, weekdays, created_at AS createdAt FROM habits WHERE id = ? AND user_id = ?',
  insert: 'INSERT INTO habits (id, user_id, title, effort, weekdays, created_at) VALUES (?, ?, ?, ?, ?, ?)',
};

const toPublic = (row) => ({
  id: row.id,
  title: row.title,
  effort: row.effort,
  weekdays: [...row.weekdays].map(Number),
  createdAt: row.createdAt,
});

export function createHabitService({ db, now }) {
  return {
    async list(user) {
      return (await db.all(SQL.listOwn, [user.id])).map(toPublic);
    },

    async create(user, { title, effort, weekdays }) {
      if ((await db.get(SQL.countOwn, [user.id])).n >= MAX_HABITS) {
        throw new ConflictError(`Limite de ${MAX_HABITS} hábitos atingido.`);
      }
      const id = randomUUID();
      await db.run(SQL.insert, [id, user.id, title, effort, [...new Set(weekdays)].sort().join(''), now()]);
      return toPublic(await db.get(SQL.findOwn, [id, user.id]));
    },

    /**
     * Para de gerar tarefas; as já criadas continuam, desligadas do hábito. O desligamento é
     * explícito, sem depender do ON DELETE SET NULL (ADR 0026).
     */
    async remove(user, id) {
      if (!(await db.get(SQL.findOwn, [id, user.id]))) throw new NotFoundError('Hábito não encontrado.');
      await db.batch([
        ['UPDATE tasks SET habit_id = NULL WHERE habit_id = ? AND user_id = ?', [id, user.id]],
        ['DELETE FROM habits WHERE id = ? AND user_id = ?', [id, user.id]],
      ]);
    },

    /** Hábitos que caem no dia da semana de `date`. */
    async dueOn(user, date) {
      const weekday = String(weekdayOf(date));
      return (await db.all(SQL.listOwn, [user.id])).filter((habit) => habit.weekdays.includes(weekday));
    },
  };
}
