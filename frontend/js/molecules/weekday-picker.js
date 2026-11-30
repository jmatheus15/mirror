import { html } from '../core/html.js';
import { WEEKDAY_LETTERS, WEEKDAY_NAMES } from '../core/copy.js';
import { button } from '../atoms/button.js';
import { label } from '../atoms/text.js';

/** Sete botões liga/desliga (D S T Q Q S S), com o nome do dia para leitores de tela. */
export const weekdayPicker = ({ selected }) => html`
  <div class="weekday-picker">
    ${label('DIAS DA SEMANA')}
    <div class="weekday-picker__days" role="group" aria-label="Dias da semana">
      ${WEEKDAY_LETTERS.map((letter, day) => button({
        variant: 'day',
        action: 'weekday',
        id: String(day),
        pressed: selected.includes(day),
        ariaLabel: WEEKDAY_NAMES[day],
        text: letter,
      }))}
    </div>
  </div>`;
