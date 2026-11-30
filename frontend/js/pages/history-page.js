import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { AppPage } from '../core/app-page.js';
import { api } from '../core/session.js';
import '../templates/history-template.js';

/** Histórico (ADR 0019): período, gráfico, tabela de dias e tarefas do dia escolhido. */
export class HistoryPage extends AppPage {
  static page = 'history';

  #days = 30;
  #selected = null;
  #history = null;

  constructor() {
    super();
    this.addEventListener('history:period', ({ detail }) => this.run(() => { this.#days = detail.days; }));
    this.addEventListener('history:day', ({ detail }) => this.run(() => this.#showDay(detail.date), { refresh: false }));
  }

  content() {
    return html`<mr-history-template></mr-history-template>`;
  }

  async refresh() {
    const [user, history] = await Promise.all([api.me(), api.history(this.#days)]);
    this.setHeader(user.name);
    this.#history = history;
    for (const card of this.querySelectorAll('[data-feed="history"]')) {
      card.data = { ...history, period: this.#days, selected: this.#selected };
    }
  }

  async #showDay(date) {
    const { tasks } = await api.tasks('all', date);
    this.#selected = date;
    this.querySelector('mr-day-detail').data = { date, tasks };
    this.querySelector('mr-history-table').data = { ...this.#history, period: this.#days, selected: date };
  }
}

define('mr-history-page', HistoryPage);
