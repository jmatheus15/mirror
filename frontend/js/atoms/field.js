import { html } from '../core/html.js';

/** Campo de texto com estilo de terminal. */
export function input({ name, type = 'text', id = name, placeholder = '', autocomplete = 'off', required = false, minlength, maxlength }) {
  return html`<input
    class="input"
    id="${id}"
    name="${name}"
    type="${type}"
    placeholder="${placeholder}"
    autocomplete="${autocomplete}"
    ${required ? html`required` : ''}
    ${minlength ? html`minlength="${minlength}"` : ''}
    ${maxlength ? html`maxlength="${maxlength}"` : ''}
  >`;
}
