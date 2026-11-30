import { html } from '../core/html.js';

/** Campo de texto com estilo de terminal. */
export function input({ name, type = 'text', id = name, value = '', placeholder = '', autocomplete = 'off', required = false, minlength, maxlength, accept }) {
  return html`<input
    class="input"
    id="${id}"
    name="${name}"
    type="${type}"
    value="${value}"
    placeholder="${placeholder}"
    autocomplete="${autocomplete}"
    ${required ? html`required` : ''}
    ${minlength ? html`minlength="${minlength}"` : ''}
    ${maxlength ? html`maxlength="${maxlength}"` : ''}
    ${accept ? html`accept="${accept}"` : ''}
  >`;
}

/** Lista de opções nativa, com o mesmo visual do campo. */
export function select({ name, id = name, options, selected }) {
  return html`<select class="input" id="${id}" name="${name}">
    ${options.map((option) => html`<option value="${option}" ${option === selected ? html`selected` : ''}>${option}</option>`)}
  </select>`;
}
