import { validate } from '../../http/validate.js';
import { EFFORT_KEYS, effortXp } from '../../domain/game.js';
import { DETAIL_FIELDS } from '../tasks/routes.js';

const ALL_WEEK = [0, 1, 2, 3, 4, 5, 6];

const createSchema = {
  title: { type: 'string', required: true, min: 1, max: 120 },
  effort: { type: 'string', required: true, enum: EFFORT_KEYS },
  weekdays: {
    type: 'array',
    required: false,
    check: (days) => days.length > 0 && days.length <= 7 && days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    message: 'lista de 1 a 7 dias entre 0 (domingo) e 6 (sábado)',
  },
  ...DETAIL_FIELDS,
};

export function habitRoutes(router, { habits }) {
  router.get('/api/habits', async (ctx) => [200, { habits: await habits.list(await ctx.user()), efforts: effortXp() }]);

  router.post('/api/habits', async (ctx) => {
    const user = await ctx.user();
    const { weekdays = ALL_WEEK, ...data } = validate(await ctx.json(), createSchema);
    return [201, await habits.create(user, { ...data, weekdays })];
  });

  router.delete('/api/habits/:id', async (ctx) => {
    await habits.remove(await ctx.user(), ctx.params.id);
    return [204];
  });
}
