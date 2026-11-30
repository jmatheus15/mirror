import { html } from '../core/html.js';

// <progress> nativo: acessível e sem style= inline (bloqueado pela CSP; ADR 0010).
export const progressBar = ({ value, max = 100, ariaLabel, thin = false }) =>
  html`<progress class="progress ${thin ? 'progress--thin' : ''}" value="${value}" max="${max}" aria-label="${ariaLabel}"></progress>`;
