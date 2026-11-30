import { html } from '../core/html.js';
import { formatDate } from '../core/copy.js';

const SLOT = 10; // largura de cada dia no viewBox
const HEIGHT = 100; // 0–100% de foco
const MIN_BAR = 1.5; // dia com tarefas mas 0% vira um traço visível

/**
 * Gráfico de barras de série única: foco (%) por dia (ADR 0019).
 * SVG esticado na largura da tela; uma área de hover do tamanho do dia com <title> nativo.
 */
export function focusChart({ days, summary }) {
  const width = days.length * SLOT;
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  const description = `Foco por dia de ${formatDate(first)} a ${formatDate(last)}. Média de ${summary.averageFocus}% nos dias com tarefas.`;

  const bars = days.map((day, i) => {
    const x = i * SLOT;
    const height = day.total ? Math.max(day.focus, MIN_BAR) : 0;
    const tip = day.total
      ? `${formatDate(day.date)}: foco ${day.focus}% (${day.completed} de ${day.total})`
      : `${formatDate(day.date)}: sem tarefas`;
    return html`<g class="chart__day">
      <title>${tip}</title>
      <rect class="chart__hit" x="${x}" y="0" width="${SLOT}" height="${HEIGHT}"></rect>
      ${height ? html`<rect class="chart__bar" x="${x + 1.5}" y="${HEIGHT - height}" width="${SLOT - 3}" height="${height}"></rect>` : ''}
    </g>`;
  });

  return html`
    <figure class="chart">
      <div class="chart__plot">
        <span class="chart__tick chart__tick--top" aria-hidden="true">100%</span>
        <span class="chart__tick chart__tick--mid" aria-hidden="true">50%</span>
        <svg class="chart__svg" viewBox="0 0 ${width} ${HEIGHT}" preserveAspectRatio="none" role="img" aria-label="${description}">
          <line class="chart__grid" x1="0" x2="${width}" y1="0.5" y2="0.5" vector-effect="non-scaling-stroke"></line>
          <line class="chart__grid" x1="0" x2="${width}" y1="50" y2="50" vector-effect="non-scaling-stroke"></line>
          <line class="chart__baseline" x1="0" x2="${width}" y1="${HEIGHT}" y2="${HEIGHT}" vector-effect="non-scaling-stroke"></line>
          ${bars}
        </svg>
      </div>
      <figcaption class="chart__axis"><span>${formatDate(first)}</span><span>${formatDate(last)}</span></figcaption>
    </figure>`;
}
