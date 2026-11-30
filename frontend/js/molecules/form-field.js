import { html } from '../core/html.js';
import { input, select } from '../atoms/field.js';

const labelled = (text, id, control) => html`
  <div class="form-field">
    <label class="form-field__label" for="${id}">${text}</label>
    ${control}
  </div>`;

/** Rótulo visível + campo de texto. */
export const formField = ({ text, ...field }) => labelled(text, field.id ?? field.name, input(field));

/** Rótulo visível + lista de opções. */
export const selectField = ({ text, ...field }) => labelled(text, field.id ?? field.name, select(field));
