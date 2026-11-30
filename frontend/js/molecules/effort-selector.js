import { html } from '../core/html.js';
import { button } from '../atoms/button.js';
import { EFFORT_LABELS } from '../core/copy.js';

/** Três botões de dificuldade. `efforts` vem da API: { light: 10, medium: 25, heavy: 50 }. */
export const effortSelector = ({ efforts, selected }) => html`
  <div class="effort-selector" role="group" aria-label="Dificuldade">
    ${Object.entries(efforts).map(([key, xp]) => button({
      variant: 'effort',
      action: 'select-effort',
      id: key,
      pressed: key === selected,
      content: html`<span>${EFFORT_LABELS[key] ?? key}</span> <small>${xp} XP</small>`,
    }))}
  </div>`;
