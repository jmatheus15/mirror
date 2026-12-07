// Segurança do front: XSS nos componentes e uso proibido de APIs perigosas (ADR 0011).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { taskItem } from '../js/molecules/task-item.js';
import { achievementItem } from '../js/molecules/achievement-item.js';
import { cardHeader } from '../js/molecules/card-header.js';
import { formField, selectField } from '../js/molecules/form-field.js';
import { filterTabs } from '../js/molecules/filter-tabs.js';
import { effortSelector } from '../js/molecules/effort-selector.js';
import { weekDay } from '../js/molecules/week-day.js';
import { effortTag } from '../js/atoms/indicator.js';
import { button } from '../js/atoms/button.js';
import { escapeHtml } from '../js/core/html.js';
import { navLink } from '../js/atoms/link.js';
import { historyRow } from '../js/molecules/history-row.js';
import { focusChart } from '../js/molecules/focus-chart.js';
import { habitItem } from '../js/molecules/habit-item.js';

const FRONT = fileURLToPath(new URL('..', import.meta.url));

const XSS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
  "' onmouseover='alert(1)",
  '`${alert(1)}`',
  'javascript:alert(1)//<a>',
];

// Cada componente recebe o mesmo valor `v` em todos os campos que vêm do usuário/API.
const COMPONENTS = {
  taskItem: (v) => taskItem({ id: v, title: v, effort: v, xp: v, earnedXp: v, completed: false, quick: true }),
  taskItemDone: (v) => taskItem({ id: v, title: v, effort: v, xp: v, earnedXp: v, completed: true, quick: true }),
  taskItemEditing: (v) => taskItem({ id: v, title: v, effort: v, xp: v, earnedXp: v, completed: false, quick: false }, { editing: true }),
  selectField: (v) => selectField({ text: v, name: v, id: v, options: [v, 'UTC'], selected: v }),
  formFieldWithValue: (v) => formField({ text: v, name: v, value: v }),
  taskItemReadOnly: (v) => taskItem({ id: v, title: v, effort: v, xp: v, earnedXp: v, completed: true, quick: true }, { readOnly: true }),
  navLink: (v) => navLink({ href: v, text: v, current: true }),
  historyRow: (v) => historyRow({ date: '2026-11-30', status: v, total: v, completed: v, focus: v, xp: v }),
  habitItem: (v) => habitItem({ id: v, title: v, effort: v, weekdays: [1] }),
  habitItemDetails: (v) => habitItem({ id: v, title: v, effort: v, weekdays: [1], time: v, description: v }),
  taskItemDetails: (v) => taskItem({ id: v, title: v, effort: v, xp: v, earnedXp: v, completed: false, quick: false, time: v, description: v }),
  taskItemHabit: (v) => taskItem({ id: v, title: v, effort: v, xp: v, earnedXp: v, completed: false, quick: false, habitId: v }),
  focusChart: (v) => focusChart({ days: [{ date: '2026-11-30', total: 1, completed: v, focus: 50 }], summary: { averageFocus: v } }),
  achievementItem: (v) => achievementItem({ code: v, name: v, hint: v, unlocked: true }),
  cardHeader: (v) => cardHeader({ label: v, subtitle: v, code: v }),
  formField: (v) => formField({ text: v, name: v, placeholder: v }),
  filterTabs: (v) => filterTabs({ active: v, counts: { total: v, pending: v, completed: v } }),
  effortSelector: (v) => effortSelector({ efforts: { [v]: v }, selected: v }),
  weekDay: (v) => weekDay({ date: v, weekday: 0, status: v, today: true }),
  effortTag: (v) => effortTag(v),
  button: (v) => button({ text: v, action: v, id: v, variant: v, ariaLabel: v }),
};

const SAFE = 'VALOR_INOFENSIVO';

describe('XSS: todo dado do usuário é escapado', () => {
  for (const payload of XSS) {
    it(`neutraliza ${payload}`, () => {
      for (const [name, render] of Object.entries(COMPONENTS)) {
        const attacked = String(render(payload));
        // 1) O ataque nunca aparece cru.
        assert.ok(!attacked.includes(payload), `${name}: payload intacto`);
        // 2) A estrutura HTML é idêntica à de um valor inofensivo: o ataque virou só texto.
        assert.equal(attacked.replaceAll(escapeHtml(payload), SAFE), String(render(SAFE)), `${name}: estrutura mudou`);
      }
    });
  }
});

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

describe('APIs perigosas no código do front', () => {
  const jsFiles = listFiles(path.join(FRONT, 'js')).filter((f) => f.endsWith('.js'));

  it('innerHTML só dentro de BaseElement.render', () => {
    const offenders = jsFiles.filter((f) => /\binnerHTML\b/.test(readFileSync(f, 'utf8')) && !f.endsWith('base-element.js'));
    assert.deepEqual(offenders, []);
  });

  it('nada de eval, new Function, document.write, outerHTML ou insertAdjacentHTML', () => {
    const forbidden = /\beval\s*\(|new\s+Function\s*\(|document\.write|\.outerHTML\s*=|insertAdjacentHTML|setTimeout\s*\(\s*['"`]/;
    const offenders = jsFiles.filter((f) => forbidden.test(readFileSync(f, 'utf8')));
    assert.deepEqual(offenders, []);
  });

  it('templates sem style= nem on*= inline (a CSP bloquearia)', () => {
    const offenders = jsFiles.filter((f) => /\sstyle=["']|\son[a-z]+=["']/i.test(readFileSync(f, 'utf8')));
    assert.deepEqual(offenders, []);
  });

  it('index.html sem script inline, style inline ou handlers', () => {
    const page = readFileSync(path.join(FRONT, 'index.html'), 'utf8');
    assert.doesNotMatch(page, /<script(?![^>]*\bsrc=)[^>]*>/i);
    assert.doesNotMatch(page, /<style|\sstyle=|\son[a-z]+=/i);
    assert.doesNotMatch(page, /cdn\.tailwindcss|unpkg|jsdelivr/i);
  });
});
