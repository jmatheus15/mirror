// Cartões do histórico (ADR 0019). Todos são um CardElement e recebem o objeto do /api/history.
import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { CardElement } from '../core/card-element.js';
import { formatDate } from '../core/copy.js';
import { caption } from '../atoms/text.js';
import { metric } from '../molecules/metric.js';
import { periodTabs } from '../molecules/filter-tabs.js';
import { focusChart } from '../molecules/focus-chart.js';
import { historyRow } from '../molecules/history-row.js';
import { taskItem } from '../molecules/task-item.js';

/** Período + números do período. Emite: history:period { days }. */
export class HistorySummary extends CardElement {
  static label = 'HISTÓRICO';

  constructor() {
    super();
    this.on('click', '[data-action="period"]', (btn) => this.emit('history:period', { days: Number(btn.dataset.id) }));
  }

  code(data) {
    return data ? `${formatDate(data.from)} — ${formatDate(data.to)}` : '';
  }

  body({ summary, period }) {
    return html`
      ${periodTabs({ active: period })}
      <div class="summary-grid">
        ${metric({ name: 'DIAS DE SUCESSO', value: summary.successDays, size: 'lg' })}
        ${metric({ name: 'DIAS ATIVOS', value: summary.activeDays, size: 'lg' })}
        ${metric({ name: 'FOCO MÉDIO', value: html`${summary.averageFocus}<small>%</small>`, size: 'lg' })}
        ${metric({ name: 'XP NO PERÍODO', value: summary.xp, size: 'lg' })}
      </div>`;
  }
}

export class FocusChart extends CardElement {
  static label = 'FOCO POR DIA';
  static subtitle = 'Porcentagem de tarefas concluídas em cada dia.';

  body(history) {
    return focusChart(history);
  }
}

/** Tabela dos dias com tarefas, do mais recente ao mais antigo. Emite: history:day { date }. */
export class HistoryTable extends CardElement {
  static label = 'DIAS';
  static subtitle = 'Dias com tarefas no período.';

  constructor() {
    super();
    this.on('click', '[data-action="view-day"]', (btn) => this.emit('history:day', { date: btn.dataset.id }));
  }

  body({ days, selected }) {
    const active = days.filter((day) => day.total > 0).reverse();
    if (!active.length) return caption('Nenhuma tarefa neste período.');
    return html`
      <div class="table-wrap">
        <table class="table">
          <caption class="visually-hidden">Dias com tarefas, do mais recente ao mais antigo</caption>
          <thead><tr><th scope="col">Data</th><th scope="col">Feitas</th><th scope="col">Foco</th><th scope="col">XP</th><th scope="col">Status</th><th scope="col"><span class="visually-hidden">Ações</span></th></tr></thead>
          <tbody>${active.map((day) => historyRow(day, { selected: day.date === selected }))}</tbody>
        </table>
      </div>`;
  }
}

/** Tarefas do dia escolhido, só leitura. Dados: { date, tasks }. */
export class DayDetail extends CardElement {
  static label = 'TAREFAS DO DIA';
  static initialData = { date: null };

  code(data) {
    return data?.date ? formatDate(data.date, true) : '';
  }

  body({ date, tasks }) {
    if (!date) return caption('Escolha um dia na tabela para ver as tarefas.');
    if (!tasks.length) return caption('Nenhuma tarefa neste dia.');
    return html`<div class="task-list" aria-live="polite">${tasks.map((task) => taskItem(task, { readOnly: true }))}</div>`;
  }
}

define('mr-history-summary', HistorySummary);
define('mr-focus-chart', FocusChart);
define('mr-history-table', HistoryTable);
define('mr-day-detail', DayDetail);
