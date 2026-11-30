// Cartões do painel que só exibem dados. Todos são um CardElement e recebem o objeto do /api/dashboard.
import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { CardElement } from '../core/card-element.js';
import { cycleText, diagnosticText, pad } from '../core/copy.js';
import { progressBar } from '../atoms/progress.js';
import { dot } from '../atoms/indicator.js';
import { metric, statRow, diagnosticLine } from '../molecules/metric.js';
import { weekDay } from '../molecules/week-day.js';
import { achievementItem } from '../molecules/achievement-item.js';

export class PerformanceCard extends CardElement {
  static label = 'PERFORMANCE';
  static subtitle = 'Estado operacional';
  static code = '01';

  body({ today, streak }) {
    return html`
      <div class="performance__head">
        ${metric({ name: 'DESEMPENHO', value: html`${today.focus}<small>%</small>`, size: 'xl' })}
        ${metric({ name: 'PROCRASTINAÇÃO', value: today.resistance, size: 'lg' })}
      </div>
      ${progressBar({ value: today.focus, ariaLabel: `Desempenho: ${today.focus}%` })}
      <div class="scale" aria-hidden="true"><span>0</span><span>100</span></div>
      <div class="metric-grid">
        ${metric({ name: 'TAREFAS', value: pad(today.total) })}
        ${metric({ name: 'CONCLUÍDAS', value: pad(today.completed) })}
        ${metric({ name: 'IMPACTO', value: pad(today.impact, 3) })}
        ${metric({ name: 'STREAK', value: `${streak}D` })}
      </div>`;
  }
}

export class ProgressionCard extends CardElement {
  static label = 'PROGRESSÃO';
  static subtitle = 'Calibragem de experiência';
  static code = 'XP';

  body({ progress }) {
    return html`
      <div class="progression__head">
        ${metric({ name: 'NÍVEL', value: pad(progress.level), size: 'xl' })}
        <span class="progression__xp">${progress.xpInLevel} / ${progress.xpForNext}</span>
      </div>
      ${progressBar({
        value: progress.xpInLevel,
        max: progress.xpForNext,
        thin: true,
        ariaLabel: `XP do nível: ${progress.xpInLevel} de ${progress.xpForNext}`,
      })}`;
  }
}

export class DiagnosticCard extends CardElement {
  static label = 'DIAGNÓSTICO';
  static code = 'AUTO';

  body({ today }) {
    const [main, sub] = diagnosticText(today);
    return html`
      <div class="stack" aria-live="polite">
        ${diagnosticLine({ code: 'SYS.01', text: main })}
        ${diagnosticLine({ code: 'SYS.02', text: sub })}
      </div>`;
  }
}

export class WeekCard extends CardElement {
  static label = 'CICLO SEMANAL';
  static subtitle = 'Consistência operacional';
  static code = '07D';

  body({ week }) {
    const successDays = week.filter((day) => day.status === 'success').length;
    return html`
      <ol class="week" aria-label="Últimos 7 dias">${week.map(weekDay)}</ol>
      <div class="card__footer">${statRow({ name: 'DIAS CONCLUÍDOS', value: `${successDays} / 7` })}</div>`;
  }
}

export class CycleCard extends CardElement {
  static label = 'STATUS DO CICLO';
  static subtitle = 'Leitura atual do sistema.';

  body({ today }) {
    const { title, description } = cycleText(today);
    return html`
      <div class="cycle">
        <p class="cycle__title">${dot(today.cycle)}${title}</p>
        <p class="caption">${description}</p>
      </div>`;
  }
}

export class AchievementsCard extends CardElement {
  static label = 'REGISTRO';
  static subtitle = 'Marcos de consistência.';
  code(data) {
    return data ? `${data.achievements.filter((a) => a.unlocked).length} / ${data.achievements.length}` : '';
  }

  body({ achievements }) {
    return html`<ul class="achievements">${achievements.map(achievementItem)}</ul>`;
  }
}

export class TelemetryCard extends CardElement {
  static label = 'TELEMETRIA';
  static code = 'LIVE';

  body({ statistics, bestStreak }) {
    return html`
      <div class="stack">
        ${statRow({ name: 'Maior sequência', value: `${bestStreak}D` })}
        ${statRow({ name: 'Ações rápidas', value: statistics.quickActions })}
        ${statRow({ name: 'Metas alcançadas', value: statistics.goalsReached })}
        ${statRow({ name: 'Tarefas abandonadas', value: statistics.abandoned })}
      </div>`;
  }
}

define('mr-performance-card', PerformanceCard);
define('mr-progression-card', ProgressionCard);
define('mr-diagnostic-card', DiagnosticCard);
define('mr-week-card', WeekCard);
define('mr-cycle-card', CycleCard);
define('mr-achievements-card', AchievementsCard);
define('mr-telemetry-card', TelemetryCard);
