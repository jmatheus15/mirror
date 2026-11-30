import { html } from '../core/html.js';

/** Link de navegação; aria-current marca a página atual para leitores de tela. */
export const navLink = ({ href, text, current = false }) =>
  html`<a class="nav-link" href="${href}" ${current ? html`aria-current="page"` : ''}>${text}</a>`;
