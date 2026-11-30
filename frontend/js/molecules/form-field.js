import { html } from '../core/html.js';
import { input } from '../atoms/field.js';

/** Rótulo visível + campo. */
export const formField = ({ text, ...field }) => html`
  <div class="form-field">
    <label class="form-field__label" for="${field.id ?? field.name}">${text}</label>
    ${input(field)}
  </div>`;
