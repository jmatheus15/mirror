import { html } from '../core/html.js';
import { WEEKDAY_LETTERS, WEEK_STATUS_LABELS } from '../core/copy.js';

/** Um dia do ciclo semanal: letra + quadrado colorido + status em texto para leitores de tela. */
export const weekDay = ({ date, weekday, status, today }) => html`
  <li class="week-day week-day--${status} ${today ? 'week-day--today' : ''}">
    <span class="week-day__letter" aria-hidden="true">${WEEKDAY_LETTERS[weekday]}</span>
    <span class="week-day__block" aria-hidden="true"></span>
    <span class="visually-hidden">${date}${today ? ' (hoje)' : ''}: ${WEEK_STATUS_LABELS[status]}</span>
  </li>`;
