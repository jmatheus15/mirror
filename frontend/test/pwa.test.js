// PWA e fontes locais (ADR 0024).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('PWA', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));

  it('manifesto com o que o navegador exige para instalar', () => {
    for (const key of ['name', 'short_name', 'start_url', 'display', 'icons']) assert.ok(manifest[key], key);
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.lang, 'pt-BR');
    for (const icon of manifest.icons) statSync(new URL(`../${icon.src}`, import.meta.url));
  });

  it('service worker nunca guarda /api em cache (dados pessoais)', () => {
    const sw = read('sw.js');
    assert.match(sw, /url\.pathname\.startsWith\('\/api\/'\)\) return;/);
    assert.match(sw, /event\.request\.method !== 'GET'/);
  });

  it('index.html liga o manifesto e não carrega nada de outro site', () => {
    const page = read('index.html');
    assert.match(page, /<link rel="manifest" href="manifest\.webmanifest">/);
    assert.doesNotMatch(page, /https?:\/\//, 'nenhuma URL externa');
  });
});

describe('fontes locais', () => {
  it('os .woff2 existem, são woff2 de verdade e o CSS aponta para eles', () => {
    const tokens = read('css/tokens.css');
    for (const file of ['inter-latin.woff2', 'jetbrains-mono-latin.woff2']) {
      const bytes = readFileSync(new URL(`../fonts/${file}`, import.meta.url));
      assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2', file);
      assert.ok(tokens.includes(`../fonts/${file}`), file);
    }
    assert.doesNotMatch(tokens, /googleapis|gstatic/);
  });
});
