import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cycleText, diagnosticText, pad } from '../js/core/copy.js';
import { taskItem } from '../js/molecules/task-item.js';
import { effortSelector } from '../js/molecules/effort-selector.js';
import { filterTabs } from '../js/molecules/filter-tabs.js';
import { weekDay } from '../js/molecules/week-day.js';

describe('textos', () => {
  it('status do ciclo', () => {
    assert.equal(cycleText({ cycle: 'idle' }).title, 'AGUARDANDO');
    assert.equal(cycleText({ cycle: 'active', total: 3, completed: 1 }).description, '1 de 3 tarefas executadas.');
    assert.equal(cycleText({ cycle: 'done' }).title, 'CICLO CONCLUÍDO');
  });

  it('diagnóstico com singular e plural', () => {
    assert.equal(diagnosticText({ cycle: 'active', pending: 1 })[1], '1 tarefa aguardando ação.');
    assert.equal(diagnosticText({ cycle: 'started', pending: 2 })[1], '2 tarefas aguardando ação.');
  });

  it('pad', () => {
    assert.equal(pad(5), '05');
    assert.equal(pad(7, 3), '007');
  });
});

describe('moléculas', () => {
  const task = { id: 't1', title: 'Estudar', effort: 'medium', xp: 25, earnedXp: 50, completed: true, quick: true };

  it('tarefa concluída mostra XP ganho, QUICK e estado acessível', () => {
    const out = String(taskItem(task));
    assert.match(out, /\+50 XP/);
    assert.match(out, /QUICK/);
    assert.match(out, /aria-pressed="true"/);
    assert.match(out, /aria-label="Desmarcar tarefa: Estudar"/);
    assert.match(out, /task--done/);
  });

  it('tarefa pendente mostra o XP base e não tem QUICK', () => {
    const out = String(taskItem({ ...task, completed: false, quick: false, earnedXp: 0 }));
    assert.match(out, /\+25 XP/);
    assert.doesNotMatch(out, /QUICK/);
  });

  it('seletor usa o XP vindo da API (sem números fixos no front)', () => {
    const out = String(effortSelector({ efforts: { light: 11, medium: 22, heavy: 33 }, selected: 'medium' }));
    assert.match(out, /11 XP[\s\S]*22 XP[\s\S]*33 XP/);
    assert.equal(out.match(/aria-pressed="true"/g).length, 1);
  });

  it('filtros mostram contagens e marcam o ativo', () => {
    const out = String(filterTabs({ active: 'pending', counts: { total: 3, pending: 2, completed: 1 } }));
    assert.match(out, /data-id="pending"\s+aria-pressed="true"/);
    assert.match(out, /PENDENTES <span class="filters__count">2<\/span>/);
  });

  it('dia da semana tem texto para leitor de tela (a cor não fala sozinha)', () => {
    const out = String(weekDay({ date: '2026-11-30', weekday: 1, status: 'success', today: true }));
    assert.match(out, /2026-11-30 \(hoje\): dia de sucesso/);
  });
});
