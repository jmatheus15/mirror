import { html } from './html.js';
import { BaseElement } from './base-element.js';
import { cardHeader } from '../molecules/card-header.js';
import { caption } from '../atoms/text.js';

/**
 * Cartão HUD: moldura, cabeçalho e estado "carregando" ficam aqui.
 * As filhas definem `static label/subtitle/code` e implementam body(data).
 */
export class CardElement extends BaseElement {
  static label = '';
  static subtitle = '';
  static code = '';

  template(data) {
    const { label, subtitle } = this.constructor;
    return html`
      <section class="card" aria-label="${label}">
        ${cardHeader({ label, subtitle, code: this.code(data) })}
        <div class="card__body">${data ? this.body(data) : caption('Carregando…')}</div>
      </section>`;
  }

  /** Código do canto do cartão; sobrescreva quando depender dos dados. */
  code() {
    return this.constructor.code;
  }

  body() {
    throw new Error(`${this.constructor.name} precisa implementar body()`);
  }
}
