import { html } from '../core/html.js';
import { button } from '../atoms/button.js';
import { input } from '../atoms/field.js';
import { effortTag, icon } from '../atoms/indicator.js';

const separator = html`<span class="task__sep" aria-hidden="true">/</span>`;

/** Modo de edição: o título vira um campo com salvar e cancelar (Esc também cancela). */
const editForm = (task) => html`
  <form class="task__edit" data-role="edit" data-id="${task.id}">
    <label class="visually-hidden" for="edit-${task.id}">Novo título da tarefa</label>
    ${input({ name: 'title', id: `edit-${task.id}`, value: task.title, maxlength: 120 })}
    ${button({ type: 'submit', variant: 'ghost', text: 'SALVAR' })}
    ${button({ variant: 'ghost', action: 'cancel-edit', text: 'CANCELAR' })}
  </form>`;

/** Dia passado (histórico): só mostra se foi concluída, sem ações. */
const readOnlyCheck = (task) => html`<span class="btn btn--check ${task.completed ? 'is-done' : ''}" role="img"
  aria-label="${task.completed ? 'Concluída' : 'Não concluída'}">${task.completed ? icon('check') : ''}</span>`;

/** Uma tarefa da lista: concluir, dados, editar e excluir. */
export const taskItem = (task, { editing = false, readOnly = false } = {}) => html`
  <article class="task ${task.completed ? 'task--done' : ''} ${editing ? 'task--editing' : ''}">
    ${readOnly ? readOnlyCheck(task) : button({
      variant: 'check',
      action: 'toggle',
      id: task.id,
      pressed: task.completed,
      ariaLabel: `${task.completed ? 'Desmarcar' : 'Concluir'} tarefa: ${task.title}`,
      content: task.completed ? icon('check') : '',
    })}
    <div class="task__content">
      ${editing ? editForm(task) : html`<p class="task__title">${task.title}</p>`}
      ${task.description ? html`<p class="task__desc">${task.description}</p>` : ''}
      <p class="task__meta">
        ${task.time ? html`<span class="task__time">${task.time}</span>${separator}` : ''}${effortTag(task.effort)}${separator}<span>${task.xp} IMP</span>${separator}<span>+${task.completed ? task.earnedXp : task.xp} XP</span>
        ${task.quick ? html`${separator}<span class="task__quick">QUICK</span>` : ''}
        ${task.habitId ? html`${separator}<span class="task__habit">HÁBITO</span>` : ''}
      </p>
    </div>
    ${readOnly ? '' : html`<div class="task__actions">
      ${editing ? '' : button({
        variant: 'icon',
        action: 'edit',
        id: task.id,
        ariaLabel: `Editar tarefa: ${task.title}`,
        content: icon('pencil'),
      })}
      ${button({
        variant: 'delete',
        action: 'delete',
        id: task.id,
        ariaLabel: `Remover tarefa: ${task.title}`,
        content: icon('trash'),
      })}
    </div>`}
  </article>`;
