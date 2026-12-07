import { html } from '../core/html.js';
import { describeWeekdays } from '../core/copy.js';
import { button } from '../atoms/button.js';
import { effortTag, icon } from '../atoms/indicator.js';

/** Um hábito: título, dificuldade, dias e excluir. */
export const habitItem = (habit) => html`
  <li class="habit">
    <div class="task__content">
      <p class="task__title">${habit.title}</p>
      ${habit.description ? html`<p class="task__desc">${habit.description}</p>` : ''}
      <p class="task__meta">
        ${habit.time ? html`<span class="task__time">${habit.time}</span><span class="task__sep" aria-hidden="true">/</span>` : ''}${effortTag(habit.effort)}<span class="task__sep" aria-hidden="true">/</span><span>${describeWeekdays(habit.weekdays)}</span>
      </p>
    </div>
    ${button({ variant: 'delete', action: 'delete-habit', id: habit.id, ariaLabel: `Excluir hábito: ${habit.title}`, content: icon('trash') })}
  </li>`;
