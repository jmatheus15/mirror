import { BadRequestError } from '../../http/errors.js';
import { HISTORY_PERIODS, buildHistory } from '../../domain/game.js';

export function historyRoutes(router, { tasks }) {
  router.get('/api/history', async (ctx) => {
    const user = await ctx.user();
    const days = Number(ctx.query.get('days') ?? 30);
    if (!HISTORY_PERIODS.includes(days)) {
      throw new BadRequestError(`days deve ser um de: ${HISTORY_PERIODS.join(', ')}`);
    }
    return [200, buildHistory(await tasks.allTasks(user), tasks.today(user), days)];
  });
}
