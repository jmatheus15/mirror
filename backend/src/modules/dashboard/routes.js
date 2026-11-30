import { buildDashboard } from '../../domain/game.js';

export function dashboardRoutes(router, { tasks }) {
  router.get('/api/dashboard', async (ctx) => {
    const user = await ctx.user();
    const dashboard = buildDashboard(await tasks.allTasks(user), tasks.today(user));
    return [200, { user: { name: user.name }, ...dashboard }];
  });
}
