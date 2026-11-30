import { BadRequestError } from '../../http/errors.js';
import { validate } from '../../http/validate.js';
import { EFFORT_KEYS } from '../../domain/game.js';

const createSchema = {
  title: { type: 'string', required: true, min: 1, max: 120 },
  effort: { type: 'string', required: true, enum: EFFORT_KEYS },
};
const updateSchema = { completed: { type: 'boolean', required: true } };
const STATUSES = ['all', 'pending', 'completed'];

export function taskRoutes(router, { tasks }) {
  router.get('/api/tasks', (ctx) => {
    const user = ctx.user();
    const status = ctx.query.get('status') ?? 'all';
    if (!STATUSES.includes(status)) throw new BadRequestError(`status deve ser um de: ${STATUSES.join(', ')}`);
    return [200, { date: tasks.today(user), tasks: tasks.list(user, status) }];
  });

  router.post('/api/tasks', async (ctx) => {
    const user = ctx.user();
    return [201, tasks.create(user, validate(await ctx.json(), createSchema))];
  });

  router.patch('/api/tasks/:id', async (ctx) => {
    const user = ctx.user();
    const { completed } = validate(await ctx.json(), updateSchema);
    return [200, tasks.setCompleted(user, ctx.params.id, completed)];
  });

  router.delete('/api/tasks/:id', (ctx) => {
    tasks.remove(ctx.user(), ctx.params.id);
    return [204];
  });
}
