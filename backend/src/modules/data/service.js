import { randomUUID } from 'node:crypto';
import { ConflictError } from '../../http/errors.js';
import { isQuick } from '../../domain/game.js';

export const EXPORT_FORMAT = 'mirror-export';
export const EXPORT_VERSION = 1;

const SQL = {
  findUser: 'SELECT name, email, timezone FROM users WHERE id = ?',
  listHabits: 'SELECT id, title, effort, weekdays, created_at AS createdAt, time, description FROM habits WHERE user_id = ? ORDER BY created_at, rowid',
  listTasks: `
    SELECT title, effort, date, created_at AS createdAt, completed_at AS completedAt,
           quick, deleted_at AS deletedAt, habit_id AS habit, time, description
    FROM tasks WHERE user_id = ? ORDER BY date, created_at, rowid`,
  countData: 'SELECT (SELECT COUNT(*) FROM tasks WHERE user_id = ?) + (SELECT COUNT(*) FROM habits WHERE user_id = ?) AS n',
  insertHabit: 'INSERT INTO habits (id, user_id, title, effort, weekdays, created_at, time, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  insertTask: `
    INSERT INTO tasks (id, user_id, title, effort, date, created_at, completed_at, quick, deleted_at, habit_id, time, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
};

/** Exportar e importar os dados de uma conta (ADR 0021). */
export function createDataService({ db, now }) {
  return {
    async exportData(user) {
      const { name, email, timezone } = await db.get(SQL.findUser, [user.id]);
      return {
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        exportedAt: new Date(now()).toISOString(),
        user: { name, email, timezone },
        habits: (await db.all(SQL.listHabits, [user.id])).map(({ id, title, effort, weekdays, createdAt, time, description }) => ({
          ref: id, title, effort, weekdays: [...weekdays].map(Number), createdAt, time, description,
        })),
        tasks: (await db.all(SQL.listTasks, [user.id])).map((t) => ({
          title: t.title,
          effort: t.effort,
          date: t.date,
          createdAt: t.createdAt,
          completedAt: t.completedAt,
          quick: t.quick === 1,
          deletedAt: t.deletedAt,
          habit: t.habit,
          time: t.time,
          description: t.description,
        })),
      };
    },

    /**
     * Restaura hábitos e tarefas numa conta vazia, tudo ou nada (um lote atômico). Os ids são sempre
     * novos (os do arquivo viram só referências) e o selo QUICK é recalculado (ADR 0005, 0021).
     */
    async importData(user, { habits, tasks }) {
      if ((await db.get(SQL.countData, [user.id, user.id])).n > 0) {
        throw new ConflictError('A importação só funciona numa conta sem tarefas nem hábitos.');
      }
      const newIds = new Map(habits.map((habit) => [habit.ref, randomUUID()]));
      await db.batch([
        ...habits.map((habit) => [SQL.insertHabit, [
          newIds.get(habit.ref), user.id, habit.title, habit.effort, [...new Set(habit.weekdays)].sort().join(''), habit.createdAt,
          habit.time ?? null, habit.description || null,
        ]]),
        ...tasks.map((task) => [SQL.insertTask, [
          randomUUID(), user.id, task.title, task.effort, task.date, task.createdAt, task.completedAt,
          task.completedAt != null && isQuick(task.createdAt, task.completedAt) ? 1 : 0,
          task.deletedAt, task.habit == null ? null : newIds.get(task.habit),
          task.time ?? null, task.description || null,
        ]]),
      ]);
      return { habits: habits.length, tasks: tasks.length };
    },
  };
}
