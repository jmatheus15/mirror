import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { AppPage } from '../core/app-page.js';
import { api } from '../core/session.js';
import '../templates/dashboard-template.js';

/** Painel do dia. Escuta os eventos das tarefas, chama a API e redistribui os dados. */
export class DashboardPage extends AppPage {
  static page = 'dashboard';

  #filter = 'all';
  #terminalReady = false;

  constructor() {
    super();
    this.addEventListener('task:create', ({ detail }) => this.run(async () => {
      await api.createTask(detail.title, detail.effort);
      this.querySelector('mr-task-terminal').reset();
    }));
    this.addEventListener('task:toggle', ({ detail }) => this.run(() => api.setCompleted(detail.id, detail.completed)));
    this.addEventListener('task:rename', ({ detail }) => this.run(() => api.renameTask(detail.id, detail.title)));
    this.addEventListener('task:delete', ({ detail }) => this.run(() => api.deleteTask(detail.id)));
    this.addEventListener('filter:change', ({ detail }) => this.run(() => { this.#filter = detail.filter; }));
  }

  content() {
    return html`<mr-dashboard-template></mr-dashboard-template>`;
  }

  async refresh() {
    const [dashboard, list] = await Promise.all([api.dashboard(), api.tasks(this.#filter)]);
    this.setHeader(dashboard.user.name);
    for (const card of this.querySelectorAll('[data-feed="dashboard"]')) card.data = dashboard;
    this.querySelector('mr-task-list').data = { tasks: list.tasks, filter: this.#filter, counts: dashboard.today };
    if (!this.#terminalReady) {
      // Só uma vez: re-renderizar o terminal apagaria o texto digitado.
      this.querySelector('mr-task-terminal').data = { efforts: dashboard.efforts };
      this.#terminalReady = true;
    }
  }
}

define('mr-dashboard-page', DashboardPage);
