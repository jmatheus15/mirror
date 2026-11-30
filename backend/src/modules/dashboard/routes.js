import { buildDashboard } from '../../domain/game.js';

export function dashboardRoutes(router, { tasks }) {
  router.get('/api/dashboard', (ctx) => {
    const user = ctx.user();
    const dashboard = buildDashboard(tasks.allForDashboard(user), tasks.today(user));
    return [200, { user: { name: user.name }, ...dashboard }];
  });
}
