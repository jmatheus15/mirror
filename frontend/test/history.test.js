import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate } from '../js/core/copy.js';
import { focusChart } from '../js/molecules/focus-chart.js';
import { historyRow } from '../js/molecules/history-row.js';
import { periodTabs } from '../js/molecules/filter-tabs.js';
import { taskItem } from '../js/molecules/task-item.js';
import { navLink } from '../js/atoms/link.js';

const day = (date, total, completed, focus) => ({ date, total, completed, focus, xp: 0, status: 'success' });

describe('histórico: componentes', () => {
  it('formatDate', () => {
    assert.equal(formatDate('2026-11-30'), '30/11');
    assert.equal(formatDate('2026-11-30', true), '30/11/2026');
  });

  it('gráfico: altura da barra = foco; dia vazio sem barra; 0% com tarefas vira traço', () => {
    const out = String(focusChart({
      days: [day('2026-11-28', 2, 2, 100), day('2026-11-29', 0, 0, 0), day('2026-11-30', 4, 0, 0)],
      summary: { averageFocus: 50 },
    }));
    const bars = [...out.matchAll(/class="chart__bar" x="([\d.]+)" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/g)]
      .map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
    assert.deepEqual(bars, [[1.5, 0, 100], [21.5, 98.5, 1.5]]);
    assert.equal((out.match(/class="chart__hit"/g) ?? []).length, 3, 'área de hover em todos os dias');
    assert.match(out, /viewBox="0 0 30 100"/);
  });

  it('gráfico tem descrição acessível e dicas por dia', () => {
    const out = String(focusChart({ days: [day('2026-11-30', 3, 2, 67)], summary: { averageFocus: 67 } }));
    assert.match(out, /role="img" aria-label="Foco por dia de 30\/11 a 30\/11\. Média de 67% nos dias com tarefas\."/);
    assert.match(out, /<title>30\/11: foco 67% \(2 de 3\)<\/title>/);
  });

  it('linha da tabela: status com texto e botão com nome acessível', () => {
    const out = String(historyRow({ ...day('2026-11-29', 3, 1, 33), status: 'failed', xp: 25 }, { selected: true }));
    assert.match(out, /<th scope="row">29\/11\/2026<\/th>/);
    assert.match(out, /dia não fechado/);
    assert.match(out, /aria-label="Ver tarefas de 29\/11\/2026"/);
    assert.match(out, /class="is-selected"/);
  });

  it('abas de período marcam a ativa', () => {
    const out = String(periodTabs({ active: 7 }));
    assert.match(out, /data-id="7"\s+aria-pressed="true"/);
    assert.equal((out.match(/aria-pressed="true"/g) ?? []).length, 1);
  });

  it('tarefa só leitura não tem botões de ação', () => {
    const out = String(taskItem({ id: 't', title: 'Velha', effort: 'light', xp: 10, earnedXp: 10, completed: true, quick: false }, { readOnly: true }));
    assert.doesNotMatch(out, /<button/);
    assert.match(out, /aria-label="Concluída"/);
  });

  it('link de navegação marca a página atual', () => {
    assert.match(String(navLink({ href: '#/historico', text: 'HISTÓRICO', current: true })), /aria-current="page"/);
    assert.doesNotMatch(String(navLink({ href: '#/', text: 'PAINEL' })), /aria-current/);
  });
});
