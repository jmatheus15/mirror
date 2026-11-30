import { html } from './html.js';
import { BaseElement } from './base-element.js';
import { errorText } from './copy.js';
import { api } from './session.js';
import { readJsonFile, saveJson } from './files.js';
import '../organisms/app-header.js';
import '../organisms/profile-dialog.js';

/**
 * Base das páginas de quem está logado (ADR 0019): cabeçalho, diálogo de perfil,
 * mensagem de erro e sair ficam aqui. As filhas definem `static page`, content() e refresh().
 */
export class AppPage extends BaseElement {
  static initialData = {};
  static page = '';

  constructor() {
    super();
    this.addEventListener('profile:open', () => this.run(async () => this.dialog.open(await api.me()), { refresh: false }));
    this.addEventListener('profile:save', ({ detail }) => this.runInDialog(() => api.updateProfile(detail), 'Dados salvos.'));
    this.addEventListener('profile:password', ({ detail }) => this.runInDialog(async () => {
      await api.changePassword(detail.currentPassword, detail.newPassword);
      this.dialog.resetForm('password');
    }, 'Senha alterada. As outras sessões foram encerradas.'));
    this.addEventListener('profile:export', () => this.runInDialog(async () => {
      const file = await api.exportData();
      saveJson(file, `mirror-${file.exportedAt.slice(0, 10)}.json`);
    }, 'Arquivo baixado.', { refresh: false }));
    this.addEventListener('profile:import', ({ detail }) => this.runInDialog(async () => {
      const { imported } = await api.importData(await readJsonFile(detail.file));
      this.dialog.resetForm('import');
      this.dialog.showMessage(`Importados: ${imported.tasks} tarefas e ${imported.habits} hábitos.`);
    }));
    this.addEventListener('profile:delete', ({ detail }) => this.runInDialog(async () => {
      await api.deleteAccount(detail.password);
      this.emit('session:end');
    }, '', { refresh: false }));
    this.addEventListener('auth:logout', () => this.logout());
  }

  get dialog() {
    return this.querySelector('mr-profile-dialog');
  }

  connectedCallback() {
    super.connectedCallback();
    // Primeira carga com o mesmo tratamento de erro (ex.: token expirado volta ao login).
    this.run(() => {});
  }

  template() {
    return html`
      <mr-app-header></mr-app-header>
      <p class="page-error container" data-role="page-error" role="alert"></p>
      ${this.content()}
      <mr-profile-dialog></mr-profile-dialog>`;
  }

  content() {
    throw new Error(`${this.constructor.name} precisa implementar content()`);
  }

  /** Busca os dados da página e entrega aos componentes. */
  async refresh() {}

  setHeader(name) {
    this.querySelector('mr-app-header').data = { name, page: this.constructor.page };
  }

  /** Executa uma ação, recarrega a página e mostra erros num lugar só. */
  async run(action, { refresh = true } = {}) {
    this.showError('');
    try {
      await action();
      if (refresh) await this.refresh();
    } catch (error) {
      if (error.status === 401) return this.emit('session:end');
      this.showError(errorText(error));
    }
  }

  /** Igual a run(), mas a mensagem aparece dentro do diálogo de perfil. */
  async runInDialog(action, successMessage, { refresh = true } = {}) {
    try {
      await action();
      if (successMessage) this.dialog.showMessage(successMessage);
      if (refresh) await this.refresh();
    } catch (error) {
      if (error.status === 401) return this.emit('session:end');
      this.dialog.showMessage(errorText(error), true);
    }
  }

  async logout() {
    try {
      await api.logout();
    } finally {
      this.emit('session:end');
    }
  }

  showError(message) {
    this.querySelector('[data-role="page-error"]').textContent = message;
  }
}
