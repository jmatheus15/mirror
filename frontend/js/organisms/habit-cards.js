// Organismos dos hábitos (ADR 0020).
import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { CardElement } from '../core/card-element.js';
import { pad } from '../core/copy.js';
import { caption } from '../atoms/text.js';
import { weekdayPicker } from '../molecules/weekday-picker.js';
import { habitItem } from '../molecules/habit-item.js';
import { TaskTerminal } from './task-terminal.js';

const ALL_WEEK = [0, 1, 2, 3, 4, 5, 6];

/**
 * Formulário de hábito: é um terminal de tarefas (herança) com o seletor de dias a mais.
 * Emite: habit:create { title, effort, weekdays }.
 */
export class HabitForm extends TaskTerminal {
  static label = 'NOVO HÁBITO';
  static subtitle = 'Uma tarefa que aparece sozinha nos dias escolhidos.';
  static code = 'LOOP';
  static event = 'habit:create';
  static submitText = 'CRIAR HÁBITO';
  static placeholder = 'Ex.: Ler 10 páginas';

  #weekdays = new Set(ALL_WEEK);

  constructor() {
    super();
    this.on('click', '[data-action="weekday"]', (btn) => {
      const day = Number(btn.dataset.id);
      if (this.#weekdays.has(day)) this.#weekdays.delete(day);
      else this.#weekdays.add(day);
      this.#syncWeekdays();
    });
  }

  extraFields() {
    return weekdayPicker({ selected: [...this.#weekdays] });
  }

  extraValues() {
    if (!this.#weekdays.size) {
      this.setStatus('ESCOLHA AO MENOS UM DIA', true);
      return null;
    }
    return { weekdays: [...this.#weekdays].sort((a, b) => a - b) };
  }

  reset() {
    this.#weekdays = new Set(ALL_WEEK);
    this.#syncWeekdays();
    super.reset();
  }

  #syncWeekdays() {
    for (const btn of this.querySelectorAll('[data-action="weekday"]')) {
      btn.setAttribute('aria-pressed', String(this.#weekdays.has(Number(btn.dataset.id))));
    }
  }
}

/** Lista de hábitos. Dados: { habits }. Emite: habit:delete { id }. */
export class HabitList extends CardElement {
  static label = 'MEUS HÁBITOS';
  static subtitle = 'Cada um vira uma tarefa no dia em que você abre o app.';

  constructor() {
    super();
    this.on('click', '[data-action="delete-habit"]', (btn) => {
      if (confirm('Excluir este hábito?\n\nAs tarefas que ele já criou continuam na lista.')) {
        this.emit('habit:delete', { id: btn.dataset.id });
      }
    });
  }

  code(data) {
    return data ? `${pad(data.habits.length)} ATIVOS` : '';
  }

  body({ habits }) {
    if (!habits.length) return caption('Nenhum hábito ainda. Crie o primeiro ao lado.');
    return html`<ul class="habit-list">${habits.map(habitItem)}</ul>`;
  }
}

define('mr-habit-form', HabitForm);
define('mr-habit-list', HabitList);
