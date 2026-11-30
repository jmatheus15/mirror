// Regras de jogo do MIRROR. Funções puras: sem banco, sem HTTP, sem Date.now() (ADR 0005).
// Uma tarefa aqui é { effort, date, completedAt, quick, deletedAt }.

export const EFFORTS = Object.freeze({
  light: { xp: 10, weight: 1 },
  medium: { xp: 25, weight: 2 },
  heavy: { xp: 50, weight: 3 },
});
export const EFFORT_KEYS = Object.keys(EFFORTS);
/** { light: 10, medium: 25, heavy: 50 } — o front mostra estes valores em vez de repeti-los (DRY). */
export const effortXp = () => Object.fromEntries(EFFORT_KEYS.map((key) => [key, EFFORTS[key].xp]));
export const QUICK_WINDOW_MS = 60 * 60 * 1000;
export const QUICK_MULTIPLIER = 2;
export const XP_PER_LEVEL = 150;

// ---------- Datas (sempre "AAAA-MM-DD"; ADR 0007) ----------

export function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function dateInTimeZone(ms, timeZone) {
  // en-CA formata como AAAA-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(ms);
}

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "AAAA-MM-DD" de um dia que existe (recusa 2026-02-31 e 2026-13-01). */
export function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

// ---------- XP e nível ----------

const isCompleted = (task) => task.completedAt != null;

export const isQuick = (createdAt, completedAt) => completedAt - createdAt <= QUICK_WINDOW_MS;

export function earnedXp(task) {
  if (!isCompleted(task)) return 0;
  return EFFORTS[task.effort].xp * (task.quick ? QUICK_MULTIPLIER : 1);
}

/** Passar do nível N custa N × 150 XP. Derivado do total: desmarcar tarefa pode descer de nível. */
export function levelFromXp(totalXp) {
  let level = 1;
  let rest = totalXp;
  while (rest >= level * XP_PER_LEVEL) {
    rest -= level * XP_PER_LEVEL;
    level += 1;
  }
  return { level, xpInLevel: rest, xpForNext: level * XP_PER_LEVEL };
}

// ---------- Dia, streak e semana ----------

export function dayMetrics(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(isCompleted).length;
  const focus = total ? Math.round((completed / total) * 100) : 0;
  return {
    total,
    completed,
    pending: total - completed,
    focus,
    resistance: total ? 100 - focus : 100,
    impact: tasks.filter(isCompleted).reduce((sum, t) => sum + EFFORTS[t.effort].xp, 0),
  };
}

export const isSuccessDay = (tasks) => tasks.length > 0 && tasks.every(isCompleted);

/** Dias de sucesso seguidos. Enquanto hoje não fecha, conta a partir de ontem. */
export function streak(successDates, today) {
  let day = successDates.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (successDates.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

/** success = tudo feito · failed = dia passado com pendência · pending = hoje em aberto · empty = sem tarefas */
export function dayStatus(date, tasks, today) {
  if (isSuccessDay(tasks)) return 'success';
  if (tasks.length) return date === today ? 'pending' : 'failed';
  return 'empty';
}

/** As últimas `count` datas até hoje, da mais antiga para a mais nova. */
export const lastDates = (today, count) => Array.from({ length: count }, (_, i) => addDays(today, i - (count - 1)));

export function week(today, tasksByDate) {
  return lastDates(today, 7).map((date) => ({
    date,
    weekday: weekdayOf(date),
    status: dayStatus(date, tasksByDate.get(date) ?? [], today),
    today: date === today,
  }));
}

const aliveTasks = (tasks) => tasks.filter((t) => t.deletedAt == null);

function groupByDate(tasks) {
  const byDate = new Map();
  for (const task of tasks) {
    if (!byDate.has(task.date)) byDate.set(task.date, []);
    byDate.get(task.date).push(task);
  }
  return byDate;
}

/** idle = sem tarefas · started = nenhuma feita · active = parcial · done = todas feitas */
export function cycleStatus({ total, completed }) {
  if (!total) return 'idle';
  if (completed === total) return 'done';
  return completed ? 'active' : 'started';
}

export const ACHIEVEMENTS = Object.freeze([
  { code: '01', name: 'PRIMEIRO PASSO', rule: (s) => s.completedTotal >= 1 },
  { code: '02', name: 'CONSISTÊNCIA', rule: (s) => s.streak >= 3 },
  { code: '03', name: 'FOCO', rule: (s) => s.completedTotal >= 10 },
  { code: '04', name: 'EVOLUÇÃO', rule: (s) => s.level >= 5 },
]);

// ---------- Painel ----------

/**
 * Monta tudo o que o painel mostra a partir das tarefas do usuário (inclusive excluídas).
 * shortcut: recalcula sobre todas as tarefas a cada chamada; com milhares de tarefas, criar resumo por dia.
 */
export function buildDashboard(allTasks, today) {
  const tasks = aliveTasks(allTasks);
  const byDate = groupByDate(tasks);
  const successDates = new Set([...byDate].filter(([, ts]) => isSuccessDay(ts)).map(([d]) => d));

  const totalXp = tasks.reduce((sum, t) => sum + earnedXp(t), 0);
  const progress = { totalXp, ...levelFromXp(totalXp) };
  const todayMetrics = dayMetrics(byDate.get(today) ?? []);
  const currentStreak = streak(successDates, today);
  const completedTotal = tasks.filter(isCompleted).length;
  const facts = { completedTotal, streak: currentStreak, level: progress.level };

  return {
    date: today,
    efforts: effortXp(),
    today: { ...todayMetrics, cycle: cycleStatus(todayMetrics) },
    progress,
    streak: currentStreak,
    week: week(today, byDate),
    achievements: ACHIEVEMENTS.map(({ code, name, rule }) => ({ code, name, unlocked: rule(facts) })),
    statistics: {
      quickActions: tasks.filter((t) => isCompleted(t) && t.quick).length,
      goalsReached: successDates.size,
      abandoned: allTasks.filter((t) => t.deletedAt != null && !isCompleted(t)).length,
    },
  };
}

// ---------- Histórico ----------

export const HISTORY_PERIODS = Object.freeze([7, 30, 90]);

/** Um resumo por dia dos últimos `days` dias (ADR 0019), mais os totais do período. */
export function buildHistory(allTasks, today, days) {
  const byDate = groupByDate(aliveTasks(allTasks));
  const list = lastDates(today, days).map((date) => {
    const tasks = byDate.get(date) ?? [];
    const { total, completed, focus } = dayMetrics(tasks);
    return {
      date,
      weekday: weekdayOf(date),
      status: dayStatus(date, tasks, today),
      total,
      completed,
      focus,
      xp: tasks.reduce((sum, t) => sum + earnedXp(t), 0),
    };
  });
  const active = list.filter((day) => day.total > 0);
  return {
    from: list[0].date,
    to: today,
    days: list,
    summary: {
      activeDays: active.length,
      successDays: list.filter((day) => day.status === 'success').length,
      // Média só dos dias com tarefas: dia vazio não é dia ruim.
      averageFocus: active.length ? Math.round(active.reduce((sum, day) => sum + day.focus, 0) / active.length) : 0,
      xp: list.reduce((sum, day) => sum + day.xp, 0),
    },
  };
}
