import { BadRequestError } from '../../http/errors.js';
import { validate } from '../../http/validate.js';
import { EFFORT_KEYS, isValidDate } from '../../domain/game.js';
import { MAX_HABITS } from '../habits/service.js';
import { DETAIL_FIELDS } from '../tasks/routes.js';
import { EXPORT_FORMAT, EXPORT_VERSION } from './service.js';

export const IMPORT_LIMIT_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_TASKS = 10_000;

const isTimestamp = (n) => Number.isInteger(n) && n >= 0;
const TITLE = { type: 'string', required: true, min: 1, max: 120 };
const EFFORT = { type: 'string', required: true, enum: EFFORT_KEYS };
const REF = { type: 'string', min: 1, max: 64 };

const fileSchema = {
  format: { type: 'string', required: true, enum: [EXPORT_FORMAT] },
  version: { type: 'number', required: true, enum: [EXPORT_VERSION] },
  exportedAt: { type: 'string', max: 40 },
  user: { type: 'object' }, // só informativo: nome, e-mail e fuso da conta atual não mudam
  habits: { type: 'array', required: true, check: (list) => list.length <= MAX_HABITS, message: `no máximo ${MAX_HABITS} hábitos` },
  tasks: { type: 'array', required: true, check: (list) => list.length <= MAX_IMPORT_TASKS, message: `no máximo ${MAX_IMPORT_TASKS} tarefas` },
};

const habitSchema = {
  ref: { ...REF, required: true },
  title: TITLE,
  effort: EFFORT,
  weekdays: {
    type: 'array',
    required: true,
    check: (days) => days.length > 0 && days.length <= 7 && days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    message: 'lista de 1 a 7 dias entre 0 e 6',
  },
  createdAt: { type: 'number', required: true, check: isTimestamp, message: 'timestamp inválido' },
  ...DETAIL_FIELDS,
};

function taskSchema(today, now) {
  const time = { type: 'number', check: (n) => isTimestamp(n) && n <= now, message: 'timestamp inválido ou no futuro' };
  return {
    title: TITLE,
    effort: EFFORT,
    date: { type: 'string', required: true, check: (d) => isValidDate(d) && d <= today, message: 'data inválida ou no futuro' },
    createdAt: { ...time, required: true },
    completedAt: { ...time, required: true, nullable: true },
    deletedAt: { ...time, required: true, nullable: true },
    quick: { type: 'boolean' }, // ignorado: recalculado no servidor
    habit: { ...REF, required: true, nullable: true },
    ...DETAIL_FIELDS,
  };
}

/** Valida cada item e aponta qual deu erro (ex.: "tasks[3]: Dados inválidos."). */
function validateEach(list, name, schema) {
  return list.map((item, i) => {
    try {
      return validate(item, schema);
    } catch (error) {
      throw new BadRequestError(`${name}[${i}]: ${error.message}`, error.details);
    }
  });
}

export function dataRoutes(router, { data, tasks, authLimiter, now }) {
  router.get('/api/me/export', async (ctx) => {
    const user = await ctx.user();
    const file = await data.exportData(user);
    const filename = `mirror-${tasks.today(user)}.json`;
    return [200, file, { 'Content-Disposition': `attachment; filename="${filename}"` }];
  });

  router.post('/api/me/import', async (ctx) => {
    const user = await ctx.user();
    await authLimiter.hit(`import:${ctx.ip}`); // importação é pesada: mesmo limite do login
    const file = validate(await ctx.json(IMPORT_LIMIT_BYTES), fileSchema);
    const habits = validateEach(file.habits, 'habits', habitSchema);
    const taskList = validateEach(file.tasks, 'tasks', taskSchema(tasks.today(user), now()));

    const refs = new Set(habits.map((h) => h.ref));
    if (refs.size !== habits.length) throw new BadRequestError('habits: ref repetido.');
    const habitDays = new Set();
    taskList.forEach((task, i) => {
      if (task.habit == null) return;
      if (!refs.has(task.habit)) throw new BadRequestError(`tasks[${i}]: hábito "${task.habit}" não existe no arquivo.`);
      const key = `${task.habit}|${task.date}`;
      if (habitDays.has(key)) throw new BadRequestError(`tasks[${i}]: duas tarefas do mesmo hábito no mesmo dia.`);
      habitDays.add(key);
    });

    return [200, { imported: await data.importData(user, { habits, tasks: taskList }) }];
  });
}
