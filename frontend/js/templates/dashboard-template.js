import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import '../organisms/dashboard-cards.js';
import '../organisms/task-terminal.js';
import '../organisms/task-list.js';

/**
 * Layout do painel em 3 colunas (3 · 6 · 3), sem dados.
 * Os cartões marcados com data-feed="dashboard" recebem o objeto do /api/dashboard.
 */
export class DashboardTemplate extends BaseElement {
  static initialData = {};

  template() {
    return html`
      <main class="container dashboard" tabindex="-1">
        <div class="dashboard__col">
          <mr-performance-card data-feed="dashboard"></mr-performance-card>
          <mr-progression-card data-feed="dashboard"></mr-progression-card>
          <mr-diagnostic-card data-feed="dashboard"></mr-diagnostic-card>
        </div>
        <div class="dashboard__col dashboard__col--main">
          <mr-task-terminal></mr-task-terminal>
          <mr-task-list></mr-task-list>
        </div>
        <div class="dashboard__col">
          <mr-week-card data-feed="dashboard"></mr-week-card>
          <mr-cycle-card data-feed="dashboard"></mr-cycle-card>
          <mr-achievements-card data-feed="dashboard"></mr-achievements-card>
          <mr-telemetry-card data-feed="dashboard"></mr-telemetry-card>
        </div>
      </main>`;
  }
}

define('mr-dashboard-template', DashboardTemplate);
