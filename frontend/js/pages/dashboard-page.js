import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import { errorText } from '../core/copy.js';
import { api } from '../core/session.js';
import '../organisms/app-header.js';
import '../organisms/profile-dialog.js';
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
    // Tarefas
    this.addEventListener('task:create', ({ detail }) => this.#run(async () => {
      await api.createTask(detail.title, detail.effort);
      this.querySelector('mr-task-terminal').reset();
    }));
    this.addEventListener('task:toggle', ({ detail }) => this.#run(() => api.setCompleted(detail.id, detail.completed)));
    this.addEventListener('task:rename', ({ detail }) => this.#run(() => api.renameTask(detail.id, detail.title)));
    this.addEventListener('task:delete', ({ detail }) => this.#run(() => api.deleteTask(detail.id)));
    this.addEventListener('filter:change', ({ detail }) => this.#run(() => { this.#filter = detail.filter; }));

    // Perfil e conta
    this.addEventListener('profile:open', () => this.#run(async () => this.#dialog.open(await api.me()), { refresh: false }));
    this.addEventListener('profile:save', ({ detail }) => this.#runInDialog(
      () => api.updateProfile(detail),
      'Dados salvos.',
    ));
    this.addEventListener('profile:password', ({ detail }) => this.#runInDialog(async () => {
      await api.changePassword(detail.currentPassword, detail.newPassword);
      this.#dialog.resetForm('password');
    }, 'Senha alterada. As outras sessões foram encerradas.'));
    this.addEventListener('profile:delete', ({ detail }) => this.#runInDialog(async () => {
      await api.deleteAccount(detail.password);
      this.emit('session:end');
    }, '', { refresh: false }));

    this.addEventListener('auth:logout', () => this.#logout());
  }

  get #dialog() {
    return this.querySelector('mr-profile-dialog');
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
      <mr-dashboard-template></mr-dashboard-template>
      <mr-profile-dialog></mr-profile-dialog>`;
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
  async #run(action, { refresh = true } = {}) {
    this.#showError('');
    try {
      await action();
      if (refresh) await this.#refresh();
    } catch (error) {
      if (error.status === 401) return this.emit('session:end');
      this.#showError(errorText(error));
    }
  }

  /** Igual a #run, mas a mensagem (de sucesso ou erro) aparece dentro do diálogo de perfil. */
  async #runInDialog(action, successMessage, { refresh = true } = {}) {
    try {
      await action();
      if (successMessage) this.#dialog.showMessage(successMessage);
      if (refresh) await this.#refresh();
    } catch (error) {
      if (error.status === 401) return this.emit('session:end');
      this.#dialog.showMessage(errorText(error), true);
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
