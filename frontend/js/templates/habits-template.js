import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import '../organisms/habit-cards.js';

/** Layout dos hábitos: formulário e lista lado a lado (empilhados no celular). */
export class HabitsTemplate extends BaseElement {
  static initialData = {};

  template() {
    return html`
      <main class="container habits" tabindex="-1">
        <mr-habit-form></mr-habit-form>
        <mr-habit-list></mr-habit-list>
      </main>`;
  }
}

define('mr-habits-template', HabitsTemplate);
