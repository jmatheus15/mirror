import { html } from '../core/html.js';
import { button } from '../atoms/button.js';

/** Grupo de abas (botões com aria-pressed). options: [{ key, content }]. */
export const tabs = ({ label, action, active, options }) => html`
  <div class="filters" role="group" aria-label="${label}">
    ${options.map(({ key, content }) => button({ variant: 'filter', action, id: key, pressed: key === active, content }))}
  </div>`;

const FILTERS = [
  { key: 'all', name: 'TODAS', count: 'total' },
  { key: 'pending', name: 'PENDENTES', count: 'pending' },
  { key: 'completed', name: 'CONCLUÍDAS', count: 'completed' },
];

/** Abas de filtro da lista. `counts` é o bloco `today` do painel. */
export const filterTabs = ({ active, counts }) => tabs({
  label: 'Filtrar tarefas',
  action: 'filter',
  active,
  options: FILTERS.map(({ key, name, count }) => ({
    key,
    content: html`${name} <span class="filters__count">${counts[count]}</span>`,
  })),
});

/** Abas de período do histórico. */
export const periodTabs = ({ active, periods = [7, 30, 90] }) => tabs({
  label: 'Período',
  action: 'period',
  active: String(active),
  options: periods.map((days) => ({ key: String(days), content: `${days} DIAS` })),
});
