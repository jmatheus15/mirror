import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, html } from '../js/core/html.js';

describe('html``', () => {
  it('escapa os 6 caracteres perigosos', () => {
    assert.equal(escapeHtml(`<a href="x" title='y'>&\``), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&#96;');
  });

  it('escapa valores interpolados e preserva o HTML do template', () => {
    assert.equal(String(html`<p>${'<b>oi</b>'}</p>`), '<p>&lt;b&gt;oi&lt;/b&gt;</p>');
  });

  it('não escapa de novo um html`` aninhado', () => {
    const inner = html`<b>${'<i>'}</b>`;
    assert.equal(String(html`<p>${inner}</p>`), '<p><b>&lt;i&gt;</b></p>');
  });

  it('junta listas e ignora null, undefined e false', () => {
    assert.equal(String(html`${['a', html`<br>`, '<']}|${null}|${undefined}|${false}|${0}`), 'a<br>&lt;||||0');
  });
});
