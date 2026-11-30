import { html } from '../core/html.js';
import { codeTag } from '../atoms/text.js';

export const achievementItem = ({ code, name, unlocked }) => html`
  <li class="achievement ${unlocked ? 'achievement--unlocked' : ''}">
    ${codeTag(code, 'achievement__code')}
    <span class="achievement__name">${name}</span>
    <span class="visually-hidden">${unlocked ? 'desbloqueada' : 'bloqueada'}</span>
  </li>`;
