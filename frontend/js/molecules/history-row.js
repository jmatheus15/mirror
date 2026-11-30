import { html } from '../core/html.js';
import { WEEK_STATUS_LABELS, formatDate } from '../core/copy.js';
import { button } from '../atoms/button.js';

/** Uma linha da tabela de dias. O status tem cor E texto. */
export const historyRow = (day, { selected = false } = {}) => html`
  <tr class="${selected ? 'is-selected' : ''}">
    <th scope="row">${formatDate(day.date, true)}</th>
    <td>${day.completed} / ${day.total}</td>
    <td>${day.focus}%</td>
    <td>${day.xp}</td>
    <td><span class="status status--${day.status}">${WEEK_STATUS_LABELS[day.status] ?? day.status}</span></td>
    <td>${button({ variant: 'ghost', action: 'view-day', id: day.date, text: 'VER', pressed: selected, ariaLabel: `Ver tarefas de ${formatDate(day.date, true)}` })}</td>
  </tr>`;
