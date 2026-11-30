import { html } from '../core/html.js';
import { codeTag } from '../atoms/text.js';

/** Conquista: código, nome, como desbloquear e o estado em texto (a cor não fala sozinha). */
export const achievementItem = ({ code, name, hint, unlocked }) => html`
  <li class="achievement ${unlocked ? 'achievement--unlocked' : ''}">
    ${codeTag(code, 'achievement__code')}
    <span class="achievement__text">
      <span class="achievement__name">${name}</span>
      ${hint ? html`<span class="achievement__hint">${hint}</span>` : ''}
    </span>
    <span class="visually-hidden">${unlocked ? 'desbloqueada' : 'bloqueada'}</span>
  </li>`;
