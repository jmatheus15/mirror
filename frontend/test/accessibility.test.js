// Acessibilidade: contraste dos tokens (WCAG 2.1) e regras que não podem voltar (ADR 0025).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const css = (name) => readFileSync(new URL(`../css/${name}`, import.meta.url), 'utf8');
const tokens = Object.fromEntries([...css('tokens.css').matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [m[1], m[2]]));

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const BACKGROUNDS = ['bg', 'panel-solid'];
const TEXT = ['text', 'text-soft', 'text-label', 'muted', 'dim', 'blue', 'blue-soft', 'danger', 'effort-light', 'effort-medium', 'effort-heavy'];

describe('acessibilidade: contraste', () => {
  it('a fórmula confere com valores conhecidos', () => {
    assert.equal(contrast('#000000', '#FFFFFF').toFixed(1), '21.0');
    assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
  });

  for (const bg of BACKGROUNDS) {
    for (const name of TEXT) {
      it(`texto --${name} sobre --${bg} tem ≥ 4,5:1`, () => {
        const ratio = contrast(tokens[name], tokens[bg]);
        assert.ok(ratio >= 4.5, `${ratio.toFixed(2)}:1`);
      });
    }
    it(`ícones/bordas --faint sobre --${bg} têm ≥ 3:1`, () => {
      assert.ok(contrast(tokens.faint, tokens[bg]) >= 3);
    });
  }

  it('o botão "Pular para o conteúdo" (fundo azul, texto escuro) tem ≥ 4,5:1', () => {
    assert.ok(contrast(tokens.bg, tokens.blue) >= 4.5);
  });

  it('regressão: --faint nunca é cor de texto (só ícones de lixeira e de editar)', () => {
    const allowed = new Set(['.btn--delete', '.btn--icon']);
    for (const file of readdirSync(new URL('../css/', import.meta.url))) {
      for (const [, selector, body] of css(file).matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        if (/(^|;|\s)color:\s*var\(--faint\)/.test(body)) {
          assert.ok(allowed.has(selector.trim()), `${file}: ${selector.trim()} usa --faint como cor de texto`);
        }
      }
    }
  });
});

describe('acessibilidade: estrutura', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

  it('idioma e título da página', () => {
    assert.match(page, /<html lang="pt-BR">/);
    assert.match(page, /<title>MIRROR<\/title>/);
  });

  it('o zoom não é bloqueado', () => {
    assert.doesNotMatch(page, /user-scalable=no|maximum-scale=1/);
  });

  it('animações respeitam "reduzir movimento"', () => {
    assert.match(css('base.css'), /prefers-reduced-motion: reduce/);
  });
});
