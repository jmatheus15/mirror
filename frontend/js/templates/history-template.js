import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import '../organisms/history-cards.js';

/** Layout do histórico: resumo e gráfico em cima; tabela e tarefas do dia embaixo. */
export class HistoryTemplate extends BaseElement {
  static initialData = {};

  template() {
    return html`
      <main class="container history" tabindex="-1">
        <mr-history-summary data-feed="history"></mr-history-summary>
        <mr-focus-chart data-feed="history"></mr-focus-chart>
        <div class="history__columns">
          <mr-history-table data-feed="history"></mr-history-table>
          <mr-day-detail></mr-day-detail>
        </div>
      </main>`;
  }
}

define('mr-history-template', HistoryTemplate);
