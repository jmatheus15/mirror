import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { CardElement } from '../core/card-element.js';
import { EFFORT_LABELS } from '../core/copy.js';
import { button } from '../atoms/button.js';
import { input } from '../atoms/field.js';
import { label } from '../atoms/text.js';
import { effortSelector } from '../molecules/effort-selector.js';

const NO_EFFORT = 'NÃO DEFINIDA';

/**
 * Terminal de criação de tarefa. Recebe { efforts } uma vez; depois guarda o próprio estado
 * (dificuldade escolhida) sem re-renderizar, para não apagar o que a pessoa digitou.
 * Emite: task:create { title, effort }.
 */
export class TaskTerminal extends CardElement {
  static label = 'TERMINAL DE TAREFAS';
  static subtitle = 'Transforme intenção em execução.';
  static code = 'INPUT';

  #effort = null;

  constructor() {
    super();
    this.on('click', '[data-action="select-effort"]', (target) => this.#selectEffort(target.dataset.id));
    this.on('submit', 'form', (_, event) => {
      event.preventDefault();
      this.#submit();
    });
  }

  body({ efforts }) {
    return html`
      <form class="terminal" novalidate>
        <label class="visually-hidden" for="task-title">Nova tarefa</label>
        <div class="terminal__input">
          <span class="terminal__prompt" aria-hidden="true">&gt;</span>
          ${input({ name: 'title', id: 'task-title', placeholder: 'Digite a próxima tarefa…', maxlength: 120 })}
        </div>
        <div class="terminal__row">
          ${label('DIFICULDADE')}
          <span class="terminal__status" data-role="effort-status" aria-live="polite">${NO_EFFORT}</span>
        </div>
        ${effortSelector({ efforts, selected: null })}
        ${button({ type: 'submit', variant: 'system', content: html`<span>INICIAR TAREFA</span><span class="btn__hint">ENTER</span>` })}
      </form>`;
  }

  /** Limpa o formulário depois que a página criou a tarefa. */
  reset() {
    this.querySelector('form')?.reset();
    this.#selectEffort(null);
    this.querySelector('input')?.focus();
  }

  #selectEffort(effort) {
    this.#effort = effort;
    for (const btn of this.querySelectorAll('[data-action="select-effort"]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.id === effort));
    }
    this.#setStatus(effort ? EFFORT_LABELS[effort] : NO_EFFORT);
  }

  #setStatus(text, isError = false) {
    const status = this.querySelector('[data-role="effort-status"]');
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('is-error', isError);
  }

  #submit() {
    const field = this.querySelector('input[name="title"]');
    const title = field.value.trim();
    if (!title) {
      field.focus();
      return;
    }
    if (!this.#effort) {
      this.#setStatus('SELECIONE A DIFICULDADE', true);
      setTimeout(() => { if (!this.#effort) this.#setStatus(NO_EFFORT); }, 1600);
      return;
    }
    this.emit('task:create', { title, effort: this.#effort });
  }
}

define('mr-task-terminal', TaskTerminal);
