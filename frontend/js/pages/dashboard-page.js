import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import { api } from '../core/session.js';
import '../organisms/app-header.js';
import '../templates/dashboard-template.js';

/**
 * Página do painel: único lugar que fala com a API.
 * Escuta os eventos dos organismos, chama a API e redistribui os dados.
 */
export class DashboardPage extends BaseElement {
  static initialData = {};

  #filter = 'all';
  #terminalReady = false;

  constructor() {
    super();
    this.addEventListener('task:create', ({ detail }) => this.#run(async () => {
      await api.createTask(detail.title, detail.effort);
      this.querySelector('mr-task-terminal').reset();
    }));
    this.addEventListener('task:toggle', ({ detail }) => this.#run(() => api.setCompleted(detail.id, detail.completed)));
    this.addEventListener('task:delete', ({ detail }) => this.#run(() => api.deleteTask(detail.id)));
    this.addEventListener('filter:change', ({ detail }) => this.#run(() => { this.#filter = detail.filter; }));
    this.addEventListener('auth:logout', () => this.#logout());
  }

  connectedCallback() {
    super.connectedCallback();
    // Primeira carga com o mesmo tratamento de erro (ex.: token expirado volta ao login).
    this.#run(() => {});
  }

  template() {
    return html`
      <mr-app-header></mr-app-header>
      <p class="page-error container" data-role="page-error" role="alert"></p>
      <mr-dashboard-template></mr-dashboard-template>`;
  }

  async #refresh() {
    const [dashboard, list] = await Promise.all([api.dashboard(), api.tasks(this.#filter)]);
    this.querySelector('mr-app-header').data = { name: dashboard.user.name };
    for (const card of this.querySelectorAll('[data-feed="dashboard"]')) card.data = dashboard;
    this.querySelector('mr-task-list').data = { tasks: list.tasks, filter: this.#filter, counts: dashboard.today };
    if (!this.#terminalReady) {
      // Só uma vez: re-renderizar o terminal apagaria o texto digitado.
      this.querySelector('mr-task-terminal').data = { efforts: dashboard.efforts };
      this.#terminalReady = true;
    }
  }

  /** Executa uma ação, recarrega o painel e mostra erros num lugar só. */
  async #run(action) {
    this.#showError('');
    try {
      await action();
      await this.#refresh();
    } catch (error) {
      if (error.status === 401) return this.emit('session:end');
      this.#showError(error.message);
    }
  }

  async #logout() {
    try {
      await api.logout();
    } finally {
      this.emit('session:end');
    }
  }

  #showError(message) {
    this.querySelector('[data-role="page-error"]').textContent = message;
  }
}

define('mr-dashboard-page', DashboardPage);
