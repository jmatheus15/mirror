import { randomUUID } from 'node:crypto';
import { ConflictError } from '../../http/errors.js';
import { transaction } from '../../db/database.js';
import { isQuick } from '../../domain/game.js';

export const EXPORT_FORMAT = 'mirror-export';
export const EXPORT_VERSION = 1;

/** Exportar e importar os dados de uma conta (ADR 0021). */
export function createDataService({ db, now }) {
  const findUser = db.prepare('SELECT name, email, timezone FROM users WHERE id = ?');
  const listHabits = db.prepare(
    'SELECT id, title, effort, weekdays, created_at AS createdAt FROM habits WHERE user_id = ? ORDER BY created_at, rowid',
  );
  const listTasks = db.prepare(`
    SELECT title, effort, date, created_at AS createdAt, completed_at AS completedAt,
           quick, deleted_at AS deletedAt, habit_id AS habit
    FROM tasks WHERE user_id = ? ORDER BY date, created_at, rowid`);
  const countData = db.prepare(
    'SELECT (SELECT COUNT(*) FROM tasks WHERE user_id = ?) + (SELECT COUNT(*) FROM habits WHERE user_id = ?) AS n',
  );
  const insertHabit = db.prepare(
    'INSERT INTO habits (id, user_id, title, effort, weekdays, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insertTask = db.prepare(`
    INSERT INTO tasks (id, user_id, title, effort, date, created_at, completed_at, quick, deleted_at, habit_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  return {
    exportData(user) {
      return {
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        exportedAt: new Date(now()).toISOString(),
        user: findUser.get(user.id),
        habits: listHabits.all(user.id).map(({ id, weekdays, ...habit }) => ({
          ref: id,
          ...habit,
          weekdays: [...weekdays].map(Number),
        })),
        tasks: listTasks.all(user.id).map((task) => ({ ...task, quick: task.quick === 1 })),
      };
    },

    /**
     * Restaura hábitos e tarefas numa conta vazia. Os ids são sempre novos (os do arquivo viram só
     * referências) e o selo QUICK é recalculado: o arquivo não decide regras do jogo (ADR 0005).
     */
    importData(user, { habits, tasks }) {
      if (countData.get(user.id, user.id).n > 0) {
        throw new ConflictError('A importação só funciona numa conta sem tarefas nem hábitos.');
      }
      return transaction(db, () => {
        const newIds = new Map();
        for (const habit of habits) {
          const id = randomUUID();
          newIds.set(habit.ref, id);
          insertHabit.run(id, user.id, habit.title, habit.effort, [...new Set(habit.weekdays)].sort().join(''), habit.createdAt);
        }
        for (const task of tasks) {
          const quick = task.completedAt != null && isQuick(task.createdAt, task.completedAt) ? 1 : 0;
          insertTask.run(
            randomUUID(), user.id, task.title, task.effort, task.date, task.createdAt,
            task.completedAt, quick, task.deletedAt, task.habit == null ? null : newIds.get(task.habit),
          );
        }
        return { habits: habits.length, tasks: tasks.length };
      });
    },
  };
}
