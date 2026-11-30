import { randomUUID } from 'node:crypto';
import { ConflictError, NotFoundError } from '../../http/errors.js';
import { EFFORTS, dateInTimeZone, earnedXp, isQuick } from '../../domain/game.js';

const COLUMNS = `id, title, effort, date, created_at AS createdAt, completed_at AS completedAt,
  quick, deleted_at AS deletedAt, habit_id AS habitId`;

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
});

/** `habits` (opcional) fornece dueOn(user, date): os hábitos que geram tarefa naquele dia. */
export function createTaskService({ db, now, habits }) {
  const insert = db.prepare(
    'INSERT INTO tasks (id, user_id, title, effort, date, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  // OR IGNORE + índice único (habit_id, date): gerar de novo não duplica, nem com requisições simultâneas.
  const insertFromHabit = db.prepare(
    'INSERT OR IGNORE INTO tasks (id, user_id, title, effort, date, created_at, habit_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const listByDate = db.prepare(
    `SELECT ${COLUMNS} FROM tasks WHERE user_id = ? AND date = ? AND deleted_at IS NULL ORDER BY created_at, rowid`,
  );
  const listAll = db.prepare(`SELECT ${COLUMNS} FROM tasks WHERE user_id = ?`);
  const findOwn = db.prepare(
    `SELECT ${COLUMNS} FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  );
  const updateCompletion = db.prepare(
    'UPDATE tasks SET completed_at = ?, quick = ? WHERE id = ? AND user_id = ?',
  );
  const updateTitle = db.prepare('UPDATE tasks SET title = ? WHERE id = ? AND user_id = ?');
  const softDelete = db.prepare('UPDATE tasks SET deleted_at = ? WHERE id = ? AND user_id = ?');

  const today = (user) => dateInTimeZone(now(), user.timezone);

  /**
   * Cria as tarefas de hoje vindas de hábitos, na primeira leitura do dia (ADR 0020).
   * Dias em que a pessoa não abriu o app não ganham tarefas (nem falhas) retroativas.
   */
  function ensureHabitTasks(user) {
    if (!habits) return;
    const date = today(user);
    for (const habit of habits.dueOn(user, date)) {
      insertFromHabit.run(randomUUID(), user.id, habit.title, habit.effort, date, now(), habit.id);
    }
  }

  // Tarefa de outro usuário ou inexistente: mesma resposta 404 (não revela que existe).
  function findOrFail(user, id) {
    const row = findOwn.get(id, user.id);
    if (!row) throw new NotFoundError('Tarefa não encontrada.');
    return row;
  }

  return {
    today,

    /** Tarefas de um dia (hoje por padrão). Dias passados servem ao histórico e são só leitura. */
    list(user, status = 'all', date = today(user)) {
      if (date === today(user)) ensureHabitTasks(user);
      const rows = listByDate.all(user.id, date).map(toPublic);
      if (status === 'pending') return rows.filter((t) => !t.completed);
      if (status === 'completed') return rows.filter((t) => t.completed);
      return rows;
    },

    create(user, { title, effort }) {
      const id = randomUUID();
      insert.run(id, user.id, title, effort, today(user), now());
      return toPublic(findOwn.get(id, user.id));
    },

    /** Altera título e/ou conclusão de uma tarefa de hoje. */
    update(user, id, { title, completed }) {
      const row = findOrFail(user, id);
      if (row.date !== today(user)) throw new ConflictError('Só é possível alterar tarefas de hoje.');
      if (title !== undefined) updateTitle.run(title, id, user.id);
      if (completed !== undefined) {
        const completedAt = completed ? (row.completedAt ?? now()) : null;
        const quick = completed && isQuick(row.createdAt, completedAt) ? 1 : 0;
        updateCompletion.run(completedAt, quick, id, user.id);
      }
      return toPublic(findOwn.get(id, user.id));
    },

    remove(user, id) {
      findOrFail(user, id);
      softDelete.run(now(), id, user.id);
    },

    /** Todas as tarefas, inclusive excluídas, no formato do domínio. */
    allTasks(user) {
      ensureHabitTasks(user);
      return listAll.all(user.id).map((row) => ({ ...row, quick: row.quick === 1 }));
    },
  };
}
