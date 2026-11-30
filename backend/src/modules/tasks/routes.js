import { BadRequestError } from '../../http/errors.js';
import { requireAtLeastOne, validate } from '../../http/validate.js';
import { EFFORT_KEYS, isValidDate } from '../../domain/game.js';

const TITLE = { type: 'string', required: true, min: 1, max: 120 };
const createSchema = {
  title: TITLE,
  effort: { type: 'string', required: true, enum: EFFORT_KEYS },
};
const updateSchema = {
  title: { ...TITLE, required: false },
  completed: { type: 'boolean', required: false },
};
const STATUSES = ['all', 'pending', 'completed'];

/** Data AAAA-MM-DD real (não 2026-02-31) e que não está no futuro. */
function parseDate(value, today) {
  if (!isValidDate(value)) throw new BadRequestError('date deve ser uma data válida no formato AAAA-MM-DD.');
  if (value > today) throw new BadRequestError('date não pode estar no futuro.');
  return value;
}

export function taskRoutes(router, { tasks }) {
  router.get('/api/tasks', async (ctx) => {
    const user = await ctx.user();
    const status = ctx.query.get('status') ?? 'all';
    if (!STATUSES.includes(status)) throw new BadRequestError(`status deve ser um de: ${STATUSES.join(', ')}`);
    const today = tasks.today(user);
    const date = ctx.query.has('date') ? parseDate(ctx.query.get('date'), today) : today;
    return [200, { date, tasks: await tasks.list(user, status, date) }];
  });

  router.post('/api/tasks', async (ctx) => {
    const user = await ctx.user();
    return [201, await tasks.create(user, validate(await ctx.json(), createSchema))];
  });

  router.patch('/api/tasks/:id', async (ctx) => {
    const user = await ctx.user();
    const changes = requireAtLeastOne(validate(await ctx.json(), updateSchema));
    return [200, await tasks.update(user, ctx.params.id, changes)];
  });

  router.delete('/api/tasks/:id', async (ctx) => {
    await tasks.remove(await ctx.user(), ctx.params.id);
    return [204];
  });
}
