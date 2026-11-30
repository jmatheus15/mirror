import { html } from '../core/html.js';

// Átomos de texto: a menor unidade tipográfica do HUD.

export const label = (text) => html`<p class="label">${text}</p>`;

export const caption = (text) => html`<p class="caption">${text}</p>`;

export const codeTag = (text, variant = '') => html`<span class="code-tag ${variant}">${text}</span>`;

export const metricValue = (value, size = 'md') => html`<span class="metric-value metric-value--${size}">${value}</span>`;
