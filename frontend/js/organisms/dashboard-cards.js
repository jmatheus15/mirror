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
  static label = 'DESEMPENHO DO DIA';
  static subtitle = 'Quanto do dia você já concluiu.';
  static code = 'HOJE';

  body({ today, streak }) {
    // Antes da primeira tarefa não há o que medir: "—" em vez de 0% de foco e 100% pendente.
    const empty = today.total === 0;
    return html`
      <div class="performance__head">
        ${metric({ name: 'FOCO', value: empty ? '—' : html`${today.focus}<small>%</small>`, size: 'xl' })}
        ${metric({ name: 'PENDENTE', value: empty ? '—' : html`${today.resistance}<small>%</small>`, size: 'lg' })}
      </div>
      ${progressBar({ value: today.focus, ariaLabel: `Foco do dia: ${today.focus}%` })}
      <div class="scale" aria-hidden="true"><span>0</span><span>100</span></div>
      <div class="metric-grid">
        ${metric({ name: 'TAREFAS', value: pad(today.total) })}
        ${metric({ name: 'CONCLUÍDAS', value: pad(today.completed) })}
        ${metric({ name: 'XP BASE', value: pad(today.impact, 3) })}
        ${metric({ name: 'SEQUÊNCIA', value: `${streak}D` })}
      </div>`;
  }
}

export class ProgressionCard extends CardElement {
  static label = 'PROGRESSÃO';
  static subtitle = 'XP que falta para o próximo nível.';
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
  static label = 'RESUMO';
  static code = 'AGORA';

  body({ today }) {
    const [main, sub] = diagnosticText(today);
    return html`
      <div class="stack" aria-live="polite">
        ${diagnosticLine({ code: 'SITUAÇÃO', text: main })}
        ${diagnosticLine({ code: 'PRÓXIMO PASSO', text: sub })}
      </div>`;
  }
}

export class WeekCard extends CardElement {
  static label = 'CICLO SEMANAL';
  static subtitle = 'Dias com todas as tarefas concluídas.';
  static code = '07D';

  body({ week }) {
    const successDays = week.filter((day) => day.status === 'success').length;
    return html`
      <ol class="week" aria-label="Últimos 7 dias">${week.map(weekDay)}</ol>
      <div class="card__footer">${statRow({ name: 'DIAS CONCLUÍDOS', value: `${successDays} / 7` })}</div>`;
  }
}

export class CycleCard extends CardElement {
  static label = 'STATUS DO DIA';
  static subtitle = 'Como está o seu dia agora.';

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
  static label = 'CONQUISTAS';
  static subtitle = 'Marcos desbloqueados pelo uso.';
  code(data) {
    return data ? `${data.achievements.filter((a) => a.unlocked).length} / ${data.achievements.length}` : '';
  }

  body({ achievements }) {
    return html`<ul class="achievements">${achievements.map(achievementItem)}</ul>`;
  }
}

export class TelemetryCard extends CardElement {
  static label = 'ESTATÍSTICAS';
  static code = 'TOTAL';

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
