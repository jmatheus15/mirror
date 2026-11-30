import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import '../organisms/login-form.js';

/** Layout centralizado das telas de entrada. */
export class AuthTemplate extends BaseElement {
  static initialData = {};

  template() {
    return html`<main class="auth-layout"><mr-login-form></mr-login-form></main>`;
  }
}

define('mr-auth-template', AuthTemplate);
