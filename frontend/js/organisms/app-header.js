import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import { button } from '../atoms/button.js';
import { dot } from '../atoms/indicator.js';
import { navLink } from '../atoms/link.js';

/**
 * Cabeçalho: marca, navegação (painel/histórico), nome, perfil e sair.
 * Dados: { name, page }. Emite: profile:open · auth:logout.
 */
export class AppHeader extends BaseElement {
  static initialData = {};

  constructor() {
    super();
    this.on('click', '[data-action="profile"]', () => this.emit('profile:open'));
    this.on('click', '[data-action="logout"]', () => this.emit('auth:logout'));
    // Botão e não link: um href="#..." trocaria a rota por hash (ADR 0019).
    this.on('click', '[data-action="skip"]', () => document.querySelector('main')?.focus());
  }

  template({ name, page }) {
    return html`
      ${button({ variant: 'skip', action: 'skip', text: 'Pular para o conteúdo' })}
      <header class="app-header">
        <div class="container app-header__bar">
          <p class="brand">${dot('pulse')}<span class="brand__name">MIRROR</span></p>
          <nav class="app-header__nav" aria-label="Principal">
            ${navLink({ href: '#/', text: 'PAINEL', current: page === 'dashboard' })}
            ${navLink({ href: '#/habitos', text: 'HÁBITOS', current: page === 'habits' })}
            ${navLink({ href: '#/historico', text: 'HISTÓRICO', current: page === 'history' })}
          </nav>
          <div class="app-header__user">
            ${name ? html`<span class="app-header__name">${name}</span>` : ''}
            ${button({ variant: 'ghost', action: 'profile', text: 'PERFIL' })}
            ${button({ variant: 'ghost', action: 'logout', text: 'SAIR' })}
          </div>
        </div>
      </header>`;
  }
}

define('mr-app-header', AppHeader);
