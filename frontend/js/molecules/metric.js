import { html } from '../core/html.js';
import { metricValue } from '../atoms/text.js';

/** Rótulo pequeno + número grande. */
export const metric = ({ name, value, size = 'md' }) => html`
  <div class="metric">
    <span class="metric__name">${name}</span>
    ${metricValue(value, size)}
  </div>`;

/** Linha "nome ........ valor" da telemetria e do ciclo semanal. */
export const statRow = ({ name, value }) => html`
  <div class="stat-row"><span class="stat-row__name">${name}</span><span class="stat-row__value">${value}</span></div>`;

/** Linha do diagnóstico: código do sistema + texto. */
export const diagnosticLine = ({ code, text }) => html`
  <p class="diagnostic-line"><span class="diagnostic-line__code">${code}</span>${text}</p>`;
