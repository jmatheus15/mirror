import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { CardElement } from '../core/card-element.js';
import { EFFORT_LABELS } from '../core/copy.js';
import { button } from '../atoms/button.js';
import { input } from '../atoms/field.js';
import { label } from '../atoms/text.js';
import { effortSelector } from '../molecules/effort-selector.js';

const NO_EFFORT = 'ESCOLHA UMA';

/**
 * Terminal de criação: título + dificuldade. Recebe { efforts } uma vez; depois guarda o próprio
 * estado sem re-renderizar, para não apagar o que a pessoa digitou.
 * Emite `static event` com { title, effort, ...extraValues() }.
 *
 * Pontos de extensão para as filhas (ex.: HabitForm, ADR 0020):
 * extraFields() acrescenta campos ao formulário; extraValues() devolve dados extras ou null para cancelar.
 */
export class TaskTerminal extends CardElement {
  static label = 'NOVA TAREFA';
  static subtitle = 'Escreva, escolha a dificuldade e aperte Enter.';
  static code = 'ENTER';
  static event = 'task:create';
  static submitText = 'INICIAR TAREFA';
  static placeholder = 'Digite a próxima tarefa…';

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
    const { placeholder, submitText } = this.constructor;
    const inputId = `${this.localName}-title`;
    return html`
      <form class="terminal" novalidate>
        <label class="visually-hidden" for="${inputId}">Título</label>
        <div class="terminal__input">
          <span class="terminal__prompt" aria-hidden="true">&gt;</span>
          ${input({ name: 'title', id: inputId, placeholder, maxlength: 120 })}
        </div>
        <div class="terminal__details">
          <div class="terminal__field">
            <label class="label" for="${this.localName}-time">HORÁRIO</label>
            ${input({ name: 'time', type: 'time', id: `${this.localName}-time` })}
          </div>
          <div class="terminal__field">
            <label class="label" for="${this.localName}-description">DESCRIÇÃO</label>
            ${input({ name: 'description', id: `${this.localName}-description`, placeholder: 'Opcional: detalhes, local, link…', maxlength: 500 })}
          </div>
        </div>
        <div class="terminal__row">
          ${label('DIFICULDADE')}
          <span class="terminal__status" data-role="effort-status" aria-live="polite">${NO_EFFORT}</span>
        </div>
        ${effortSelector({ efforts, selected: null })}
        ${this.extraFields()}
        ${button({ type: 'submit', variant: 'system', content: html`<span>${submitText}</span><span class="btn__hint">ENTER</span>` })}
      </form>`;
  }

  extraFields() {
    return '';
  }

  extraValues() {
    return {};
  }

  /** Limpa o formulário depois que a página criou o item. */
  reset() {
    this.querySelector('form')?.reset();
    this.#selectEffort(null);
    this.querySelector('input')?.focus();
  }

  /** Mensagem ao lado de "DIFICULDADE"; isError pinta de vermelho e volta ao normal sozinha. */
  setStatus(text, isError = false) {
    const status = this.querySelector('[data-role="effort-status"]');
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('is-error', isError);
    if (isError) setTimeout(() => this.setStatus(this.#effort ? EFFORT_LABELS[this.#effort] : NO_EFFORT), 1600);
  }

  #selectEffort(effort) {
    this.#effort = effort;
    for (const btn of this.querySelectorAll('[data-action="select-effort"]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.id === effort));
    }
    this.setStatus(effort ? EFFORT_LABELS[effort] : NO_EFFORT);
  }

  #submit() {
    const field = this.querySelector('input[name="title"]');
    const title = field.value.trim();
    if (!title) {
      field.focus();
      return;
    }
    if (!this.#effort) {
      this.setStatus('SELECIONE A DIFICULDADE', true);
      return;
    }
    const extra = this.extraValues();
    if (extra === null) return;
    // Horário e descrição são opcionais: vazios não vão para a API.
    const time = this.querySelector('input[name="time"]').value;
    const description = this.querySelector('input[name="description"]').value.trim();
    this.emit(this.constructor.event, {
      title, effort: this.#effort, ...(time && { time }), ...(description && { description }), ...extra,
    });
  }
}

define('mr-task-terminal', TaskTerminal);
