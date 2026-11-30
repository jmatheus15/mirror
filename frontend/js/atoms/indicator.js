import { html } from '../core/html.js';
import { EFFORT_LABELS } from '../core/copy.js';

/** Ponto de status. variant: pulse | idle | active | done */
export const dot = (variant) => html`<span class="dot dot--${variant}" aria-hidden="true"></span>`;

/** Etiqueta colorida de dificuldade (cor + texto: a cor nunca fala sozinha). */
export const effortTag = (effort) =>
  html`<span class="effort effort--${effort}">${EFFORT_LABELS[effort] ?? effort}</span>`;

// Ícones fixos (sem dados do usuário).
const ICONS = {
  check: html`<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>`,
  pencil: html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13 7 4 4"/></svg>`,
  close: html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  trash: html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/></svg>`,
};

export const icon = (name) => ICONS[name] ?? html``;
