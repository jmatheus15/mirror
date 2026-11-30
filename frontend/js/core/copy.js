// Textos da interface (PT-BR) que dependem de dados. Os números vêm da API.

export const EFFORT_LABELS = Object.freeze({ light: 'LEVE', medium: 'MÉDIA', heavy: 'PESADA' });

export const WEEKDAY_LETTERS = Object.freeze(['D', 'S', 'T', 'Q', 'Q', 'S', 'S']);
export const WEEKDAY_SHORT = Object.freeze(['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']);
export const WEEKDAY_NAMES = Object.freeze(['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']);

/** [1,2,3,4,5] → "DIAS ÚTEIS"; [0,6] → "FINS DE SEMANA"; 7 dias → "TODOS OS DIAS"; senão "SEG, QUA". */
export function describeWeekdays(days) {
  const key = [...days].sort((a, b) => a - b).join('');
  if (key === '0123456') return 'TODOS OS DIAS';
  if (key === '12345') return 'DIAS ÚTEIS';
  if (key === '06') return 'FINS DE SEMANA';
  return [...days].sort((a, b) => a - b).map((day) => WEEKDAY_SHORT[day] ?? day).join(', ');
}

export const WEEK_STATUS_LABELS = Object.freeze({
  success: 'dia de sucesso',
  failed: 'dia não fechado',
  pending: 'em andamento',
  empty: 'sem tarefas',
});

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Título e descrição do status do ciclo (cycle: idle | started | active | done). */
export function cycleText({ cycle, total, completed }) {
  switch (cycle) {
    case 'done':
      return { title: 'CICLO CONCLUÍDO', description: 'Todas as tarefas foram executadas. O foco foi mantido.' };
    case 'active':
      return { title: 'EXECUÇÃO EM CURSO', description: `${completed} de ${plural(total, 'tarefa')} executadas.` };
    case 'started':
      return { title: 'CICLO INICIADO', description: 'As tarefas estão aguardando execução.' };
    default:
      return { title: 'AGUARDANDO', description: 'Adicione uma tarefa para iniciar o ciclo.' };
  }
}

/** As duas linhas do diagnóstico automático. */
export function diagnosticText({ cycle, pending }) {
  if (cycle === 'idle') return ['Aguardando a primeira tarefa.', 'Defina uma tarefa para iniciar.'];
  if (cycle === 'done') return ['Todas as tarefas foram executadas.', 'Ciclo concluído com foco total.'];
  return ['Execução parcial detectada.', `${plural(pending, 'tarefa')} aguardando ação.`];
}

export const pad = (n, size = 2) => String(n).padStart(size, '0');

/** "2026-11-30" → "30/11" (ou "30/11/2026" com o ano). */
export function formatDate(date, withYear = false) {
  const [year, month, day] = String(date).split('-');
  return withYear ? `${day}/${month}/${year}` : `${day}/${month}`;
}

const FIELD_LABELS = Object.freeze({
  name: 'Nome',
  email: 'E-mail',
  password: 'Senha',
  currentPassword: 'Senha atual',
  newPassword: 'Nova senha',
  timezone: 'Fuso horário',
  title: 'Título',
});

/** Mensagem de erro legível, com o detalhe de cada campo recusado pela API. */
export function errorText(error) {
  const fields = error?.details?.fields;
  if (!fields || Array.isArray(fields)) return error?.message ?? 'Erro inesperado.';
  const detail = Object.entries(fields).map(([key, problem]) => `${FIELD_LABELS[key] ?? key}: ${problem}`).join('; ');
  return `${error.message} ${detail}.`;
}
