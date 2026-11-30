import { randomUUID } from 'node:crypto';
import { ConflictError, NotFoundError } from '../../http/errors.js';
import { weekdayOf } from '../../domain/game.js';

export const MAX_HABITS = 20;

const toPublic = (row) => ({
  id: row.id,
  title: row.title,
  effort: row.effort,
  weekdays: [...row.weekdays].map(Number),
  createdAt: row.createdAt,
});

export function createHabitService({ db, now }) {
  const listOwn = db.prepare(
    'SELECT id, title, effort, weekdays, created_at AS createdAt FROM habits WHERE user_id = ? ORDER BY created_at, rowid',
  );
  const countOwn = db.prepare('SELECT COUNT(*) AS n FROM habits WHERE user_id = ?');
  const findOwn = db.prepare(
    'SELECT id, title, effort, weekdays, created_at AS createdAt FROM habits WHERE id = ? AND user_id = ?',
  );
  const insert = db.prepare(
    'INSERT INTO habits (id, user_id, title, effort, weekdays, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const remove = db.prepare('DELETE FROM habits WHERE id = ? AND user_id = ?');

  return {
    list(user) {
      return listOwn.all(user.id).map(toPublic);
    },

    create(user, { title, effort, weekdays }) {
      if (countOwn.get(user.id).n >= MAX_HABITS) throw new ConflictError(`Limite de ${MAX_HABITS} hábitos atingido.`);
      const id = randomUUID();
      insert.run(id, user.id, title, effort, [...new Set(weekdays)].sort().join(''), now());
      return toPublic(findOwn.get(id, user.id));
    },

    /** Para de gerar tarefas; as já criadas continuam (habit_id vira NULL). */
    remove(user, id) {
      if (!findOwn.get(id, user.id)) throw new NotFoundError('Hábito não encontrado.');
      remove.run(id, user.id);
    },

    /** Hábitos que caem no dia da semana de `date`. */
    dueOn(user, date) {
      const weekday = String(weekdayOf(date));
      return listOwn.all(user.id).filter((habit) => habit.weekdays.includes(weekday));
    },
  };
}
