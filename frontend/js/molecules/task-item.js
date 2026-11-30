import { html } from '../core/html.js';
import { button } from '../atoms/button.js';
import { effortTag, icon } from '../atoms/indicator.js';

const separator = html`<span class="task__sep" aria-hidden="true">/</span>`;

/** Uma tarefa da lista: concluir, dados e excluir. */
export const taskItem = (task) => html`
  <article class="task ${task.completed ? 'task--done' : ''}">
    ${button({
      variant: 'check',
      action: 'toggle',
      id: task.id,
      pressed: task.completed,
      ariaLabel: `${task.completed ? 'Desmarcar' : 'Concluir'} tarefa: ${task.title}`,
      content: task.completed ? icon('check') : '',
    })}
    <div class="task__content">
      <p class="task__title">${task.title}</p>
      <p class="task__meta">
        ${effortTag(task.effort)}${separator}<span>${task.xp} IMP</span>${separator}<span>+${task.completed ? task.earnedXp : task.xp} XP</span>
        ${task.quick ? html`${separator}<span class="task__quick">QUICK</span>` : ''}
      </p>
    </div>
    ${button({
      variant: 'delete',
      action: 'delete',
      id: task.id,
      ariaLabel: `Remover tarefa: ${task.title}`,
      content: icon('trash'),
    })}
  </article>`;
