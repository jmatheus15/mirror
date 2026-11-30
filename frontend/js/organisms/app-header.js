import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import { button } from '../atoms/button.js';
import { dot } from '../atoms/indicator.js';

/** Cabeçalho com a marca, o nome da pessoa, perfil e sair. Emite: profile:open · auth:logout. */
export class AppHeader extends BaseElement {
  static initialData = {};

  constructor() {
    super();
    this.on('click', '[data-action="profile"]', () => this.emit('profile:open'));
    this.on('click', '[data-action="logout"]', () => this.emit('auth:logout'));
  }

  template({ name }) {
    return html`
      <header class="app-header">
        <div class="container app-header__bar">
          <p class="brand">${dot('pulse')}<span class="brand__name">MIRROR</span></p>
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
