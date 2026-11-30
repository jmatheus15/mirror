import { html } from '../core/html.js';
import { button } from '../atoms/button.js';

const FILTERS = [
  { key: 'all', name: 'TODAS', count: 'total' },
  { key: 'pending', name: 'PENDENTES', count: 'pending' },
  { key: 'completed', name: 'CONCLUÍDAS', count: 'completed' },
];

/** Abas de filtro. `counts` é o bloco `today` do painel. */
export const filterTabs = ({ active, counts }) => html`
  <div class="filters" role="group" aria-label="Filtrar tarefas">
    ${FILTERS.map(({ key, name, count }) => button({
      variant: 'filter',
      action: 'filter',
      id: key,
      pressed: key === active,
      content: html`${name} <span class="filters__count">${counts[count]}</span>`,
    }))}
  </div>`;
