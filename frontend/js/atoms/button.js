import { html } from '../core/html.js';

/**
 * Botão nativo (acessível por teclado). `action` e `id` viram data-attributes
 * para os organismos tratarem o clique por delegação.
 */
export function button({ text, action, id, variant = 'system', pressed, ariaLabel, type = 'button', content }) {
  return html`<button
    type="${type}"
    class="btn btn--${variant}"
    ${action ? html`data-action="${action}"` : ''}
    ${id ? html`data-id="${id}"` : ''}
    ${pressed === undefined ? '' : html`aria-pressed="${String(pressed)}"`}
    ${ariaLabel ? html`aria-label="${ariaLabel}"` : ''}
  >${content ?? text}</button>`;
}
