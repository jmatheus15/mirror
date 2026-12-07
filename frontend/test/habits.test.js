import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { describeWeekdays } from '../js/core/copy.js';
import { weekdayPicker } from '../js/molecules/weekday-picker.js';
import { habitItem } from '../js/molecules/habit-item.js';
import { taskItem } from '../js/molecules/task-item.js';

describe('hábitos: componentes', () => {
  it('descreve os dias de forma curta', () => {
    assert.equal(describeWeekdays([0, 1, 2, 3, 4, 5, 6]), 'TODOS OS DIAS');
    assert.equal(describeWeekdays([5, 4, 3, 2, 1]), 'DIAS ÚTEIS');
    assert.equal(describeWeekdays([6, 0]), 'FINS DE SEMANA');
    assert.equal(describeWeekdays([5, 1, 3]), 'SEG, QUA, SEX');
  });

  it('seletor de dias marca os escolhidos e nomeia cada dia', () => {
    const out = String(weekdayPicker({ selected: [1, 3] }));
    assert.equal((out.match(/data-action="weekday"/g) ?? []).length, 7);
    assert.equal((out.match(/aria-pressed="true"/g) ?? []).length, 2);
    assert.match(out, /data-id="1"\s+aria-pressed="true"\s+aria-label="segunda"/);
    assert.match(out, /data-id="0"\s+aria-pressed="false"\s+aria-label="domingo"/);
  });

  it('item de hábito mostra dias e botão de excluir com nome acessível', () => {
    const out = String(habitItem({ id: 'h1', title: 'Ler', effort: 'light', weekdays: [1, 2, 3, 4, 5] }));
    assert.match(out, /DIAS ÚTEIS/);
    assert.match(out, /LEVE/);
    assert.match(out, /aria-label="Excluir hábito: Ler"/);
  });

  it('horário e descrição aparecem na tarefa e no hábito só quando existem', () => {
    const base = { id: 't', title: 'Ler', effort: 'light', xp: 10, earnedXp: 0, completed: false, quick: false };
    const withDetails = String(taskItem({ ...base, time: '07:30', description: 'Capítulo 3' }));
    assert.match(withDetails, /task__time">07:30/);
    assert.match(withDetails, /task__desc">Capítulo 3/);
    assert.doesNotMatch(String(taskItem({ ...base, time: null, description: null })), /task__time|task__desc/);
    const habit = String(habitItem({ id: 'h1', title: 'Ler', effort: 'light', weekdays: [1], time: '21:00', description: 'Antes de dormir' }));
    assert.match(habit, /task__time">21:00/);
    assert.match(habit, /task__desc">Antes de dormir/);
  });

  it('tarefa gerada por hábito ganha a etiqueta HÁBITO', () => {
    const base = { id: 't', title: 'Ler', effort: 'light', xp: 10, earnedXp: 0, completed: false, quick: false };
    assert.match(String(taskItem({ ...base, habitId: 'h1' })), /task__habit">HÁBITO/);
    assert.doesNotMatch(String(taskItem({ ...base, habitId: null })), /HÁBITO/);
  });
});
