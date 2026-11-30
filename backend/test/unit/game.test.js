import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, buildDashboard, buildHistory, cycleStatus, dateInTimeZone, dayMetrics, earnedXp, isQuick,
  isValidDate, isValidTimeZone, levelFromXp, longestStreak, streak, week, QUICK_WINDOW_MS,
} from '../../src/domain/game.js';

const done = (effort, date, extra = {}) => ({ effort, date, completedAt: 1, quick: false, deletedAt: null, ...extra });
const open = (effort, date, extra = {}) => ({ effort, date, completedAt: null, quick: false, deletedAt: null, ...extra });

describe('datas', () => {
  it('soma dias atravessando mês e ano', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  });

  it('calcula o dia no fuso do usuário', () => {
    const t = Date.parse('2026-12-01T02:00:00Z'); // 23h do dia 30 em São Paulo
    assert.equal(dateInTimeZone(t, 'America/Sao_Paulo'), '2026-11-30');
    assert.equal(dateInTimeZone(t, 'UTC'), '2026-12-01');
  });

  it('valida datas reais no formato AAAA-MM-DD', () => {
    for (const ok of ['2026-11-30', '2024-02-29']) assert.equal(isValidDate(ok), true, ok);
    for (const bad of ['2026-02-31', '2026-13-01', '2025-02-29', '0000-00-00', '30/11/2026', '2026-1-1', "2026-11-30' OR 1=1", '']) {
      assert.equal(isValidDate(bad), false, bad);
    }
  });

  it('valida fusos IANA', () => {
    assert.equal(isValidTimeZone('America/Sao_Paulo'), true);
    assert.equal(isValidTimeZone('Marte/Olympus'), false);
  });
});

describe('XP e nível', () => {
  it('dá o dobro de XP para ação rápida', () => {
    assert.equal(earnedXp(done('medium', 'x')), 25);
    assert.equal(earnedXp(done('medium', 'x', { quick: true })), 50);
    assert.equal(earnedXp(open('heavy', 'x')), 0);
  });

  it('ação rápida vale até exatamente 1 hora', () => {
    assert.equal(isQuick(0, QUICK_WINDOW_MS), true);
    assert.equal(isQuick(0, QUICK_WINDOW_MS + 1), false);
  });

  it('passar do nível N custa N × 150', () => {
    assert.deepEqual(levelFromXp(0), { level: 1, xpInLevel: 0, xpForNext: 150 });
    assert.deepEqual(levelFromXp(149), { level: 1, xpInLevel: 149, xpForNext: 150 });
    assert.deepEqual(levelFromXp(150), { level: 2, xpInLevel: 0, xpForNext: 300 });
    assert.deepEqual(levelFromXp(450), { level: 3, xpInLevel: 0, xpForNext: 450 });
  });

  it('regressão: perder XP desce de nível (bug 7 do plano)', () => {
    assert.equal(levelFromXp(160).level, 2);
    assert.equal(levelFromXp(160 - 50).level, 1);
  });
});

describe('dia, streak e semana', () => {
  it('métricas do dia', () => {
    const m = dayMetrics([done('light', 'd'), open('heavy', 'd'), open('medium', 'd')]);
    assert.deepEqual(m, { total: 3, completed: 1, pending: 2, focus: 33, resistance: 67, impact: 10 });
    assert.deepEqual(dayMetrics([]), { total: 0, completed: 0, pending: 0, focus: 0, resistance: 100, impact: 0 });
  });

  it('regressão: streak não zera enquanto hoje está aberto (bug 6 do plano)', () => {
    const success = new Set(['2026-11-28', '2026-11-29']);
    assert.equal(streak(success, '2026-11-30'), 2);
    success.add('2026-11-30');
    assert.equal(streak(success, '2026-11-30'), 3);
  });

  it('streak quebra com um dia sem sucesso', () => {
    assert.equal(streak(new Set(['2026-11-27', '2026-11-29']), '2026-11-30'), 1);
    assert.equal(streak(new Set(['2026-11-27']), '2026-11-30'), 0);
  });

  it('semana marca sucesso, falha, pendente e vazio', () => {
    const byDate = new Map([
      ['2026-11-28', [done('light', '2026-11-28')]],
      ['2026-11-29', [open('light', '2026-11-29')]],
      ['2026-11-30', [open('light', '2026-11-30')]],
    ]);
    const days = week('2026-11-30', byDate);
    assert.equal(days.length, 7);
    assert.deepEqual(days.slice(-3).map((d) => d.status), ['success', 'failed', 'pending']);
    assert.equal(days[0].status, 'empty');
    assert.equal(days[6].today, true);
    assert.equal(days[6].weekday, 1); // segunda-feira
  });

  it('status do ciclo', () => {
    assert.equal(cycleStatus({ total: 0, completed: 0 }), 'idle');
    assert.equal(cycleStatus({ total: 2, completed: 0 }), 'started');
    assert.equal(cycleStatus({ total: 2, completed: 1 }), 'active');
    assert.equal(cycleStatus({ total: 2, completed: 2 }), 'done');
  });
});

describe('painel derivado das tarefas', () => {
  const today = '2026-11-30';

  it('regressão: metas alcançadas conta dias de sucesso (bug 3 do plano)', () => {
    const d = buildDashboard([done('light', '2026-11-29'), done('light', today)], today);
    assert.equal(d.statistics.goalsReached, 2);
    assert.equal(d.streak, 2);
  });

  it('excluída pendente conta como abandono; excluída concluída some do XP', () => {
    const d = buildDashboard([
      open('light', today, { deletedAt: 5 }),
      done('heavy', today, { deletedAt: 5 }),
      done('medium', today, { quick: true }),
    ], today);
    assert.equal(d.statistics.abandoned, 1);
    assert.equal(d.progress.totalXp, 50);
    assert.equal(d.statistics.quickActions, 1);
    assert.equal(d.today.total, 1);
  });

  it('histórico: um item por dia, do mais antigo para hoje, com totais do período', () => {
    const h = buildHistory([
      done('heavy', '2026-11-28', { quick: true }), // 100 XP
      done('light', '2026-11-29'),
      open('light', '2026-11-29'),
      open('medium', today),
      done('light', '2026-10-01'), // fora do período de 7 dias
      done('heavy', '2026-11-27', { deletedAt: 1 }), // excluída não conta
    ], today, 7);

    assert.equal(h.days.length, 7);
    assert.equal(h.from, '2026-11-24');
    assert.equal(h.to, today);
    assert.deepEqual(h.days.slice(-3).map((d) => [d.date, d.status, d.focus, d.xp]), [
      ['2026-11-28', 'success', 100, 100],
      ['2026-11-29', 'failed', 50, 10],
      ['2026-11-30', 'pending', 0, 0],
    ]);
    assert.equal(h.days[3].status, 'empty', 'dia 27 só tinha tarefa excluída');
    // Média só dos 3 dias com tarefas: (100 + 50 + 0) / 3 = 50.
    assert.deepEqual(h.summary, { activeDays: 3, successDays: 1, averageFocus: 50, xp: 110 });
  });

  it('histórico sem tarefas', () => {
    assert.deepEqual(buildHistory([], today, 30).summary, { activeDays: 0, successDays: 0, averageFocus: 0, xp: 0 });
  });

  it('conquistas: 11, cada uma com dica', () => {
    const tasks = Array.from({ length: 10 }, () => done('heavy', today, { quick: true }));
    const d = buildDashboard(tasks, today);
    const unlocked = Object.fromEntries(d.achievements.map((a) => [a.code, a.unlocked]));
    assert.deepEqual(unlocked, {
      '01': true, '02': false, '03': true, '04': false, '05': false, '06': true,
      '07': true, '08': false, '09': false, '10': false, '11': false,
    }); // 10 × 100 XP = 1000 XP → nível 4 (o 5 exige 1500)
    assert.ok(d.achievements.every((a) => a.hint.length > 0));
  });

  it('RITUAL conta só tarefas concluídas que vieram de hábito', () => {
    const tasks = Array.from({ length: 30 }, () => done('light', today, { habitId: 'h1' }));
    const ritual = (list) => buildDashboard(list, today).achievements.find((a) => a.code === '08').unlocked;
    assert.equal(ritual(tasks), true);
    assert.equal(ritual(tasks.map((t) => ({ ...t, habitId: null }))), false);
  });

  it('maior streak de todos os tempos', () => {
    const dates = new Set(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10', '2026-11-29', '2026-11-30']);
    assert.equal(longestStreak(dates), 3);
    assert.equal(longestStreak(new Set()), 0);
  });

  it('regressão: conquista de sequência não some quando o streak atual quebra', () => {
    const tasks = ['2026-11-20', '2026-11-21', '2026-11-22'].map((date) => done('light', date));
    const d = buildDashboard(tasks, today);
    assert.equal(d.streak, 0);
    assert.equal(d.bestStreak, 3);
    assert.equal(d.achievements.find((a) => a.code === '02').unlocked, true);
  });
});
