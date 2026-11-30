import { html } from '../core/html.js';
import { caption, codeTag, label } from '../atoms/text.js';

export const cardHeader = ({ label: text, subtitle, code }) => html`
  <header class="card__header">
    <div>${label(text)}${subtitle ? caption(subtitle) : ''}</div>
    ${code ? codeTag(code) : ''}
  </header>`;
