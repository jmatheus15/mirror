import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { CardElement } from '../core/card-element.js';
import { pad } from '../core/copy.js';
import { caption } from '../atoms/text.js';
import { filterTabs } from '../molecules/filter-tabs.js';
import { taskItem } from '../molecules/task-item.js';

const EMPTY = {
  all: ['Nenhuma tarefa ainda.', 'Crie uma tarefa acima. Concluir em até 1 hora vale XP em dobro (QUICK).'],
  pending: ['Nenhuma tarefa pendente.', 'Tudo em dia por aqui.'],
  completed: ['Nenhuma tarefa concluída ainda.', 'Marque uma tarefa para ela aparecer aqui.'],
};

/**
 * Lista de tarefas de hoje. Dados: { tasks, filter, counts }.
 * Emite: task:toggle { id, completed } · task:rename { id, title } · task:delete { id } · filter:change { filter }.
 */
export class TaskList extends CardElement {
  static label = 'TAREFAS DE HOJE';
  static subtitle = 'Marque o quadrado ao concluir. Em até 1 hora, o XP dobra.';

  #editingId = null;

  constructor() {
    super();
    this.on('click', '[data-action="toggle"]', (btn) => {
      this.emit('task:toggle', { id: btn.dataset.id, completed: btn.getAttribute('aria-pressed') !== 'true' });
    });
    this.on('click', '[data-action="delete"]', (btn) => {
      if (confirm('Remover esta tarefa?\n\nSe ela estiver pendente, conta como abandono.')) {
        this.emit('task:delete', { id: btn.dataset.id });
      }
    });
    this.on('click', '[data-action="filter"]', (btn) => this.emit('filter:change', { filter: btn.dataset.id }));
    this.on('click', '[data-action="edit"]', (btn) => this.#startEdit(btn.dataset.id));
    this.on('click', '[data-action="cancel-edit"]', () => this.#stopEdit());
    this.on('keydown', '[data-role="edit"]', (_, event) => {
      if (event.key === 'Escape') this.#stopEdit();
    });
    this.on('submit', '[data-role="edit"]', (form, event) => {
      event.preventDefault();
      const title = form.elements.title.value.trim();
      if (!title) return form.elements.title.focus();
      const { id } = form.dataset;
      this.#editingId = null;
      this.emit('task:rename', { id, title });
    });
  }

  code(data) {
    return data ? `${pad(data.counts.pending)} A FAZER` : '';
  }

  body({ tasks, filter, counts }) {
    const [title, hint] = EMPTY[filter] ?? EMPTY.all;
    return html`
      ${filterTabs({ active: filter, counts })}
      ${tasks.length
        ? html`<div class="task-list">${tasks.map((task) => taskItem(task, { editing: task.id === this.#editingId }))}</div>`
        : html`<div class="empty-state"><p class="empty-state__title">${title}</p>${caption(hint)}</div>`}`;
  }

  #startEdit(id) {
    this.#editingId = id;
    this.render();
    const field = this.querySelector('[data-role="edit"] input');
    field?.focus();
    field?.select();
  }

  #stopEdit() {
    const id = this.#editingId;
    this.#editingId = null;
    this.render();
    // Devolve o foco ao botão de editar, para quem navega pelo teclado não se perder.
    this.querySelector(`[data-action="edit"][data-id="${CSS.escape(id ?? '')}"]`)?.focus();
  }
}

define('mr-task-list', TaskList);
