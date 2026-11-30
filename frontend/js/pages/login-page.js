import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import { errorText } from '../core/copy.js';
import { api } from '../core/session.js';
import '../templates/auth-template.js';

/** Página de entrada: trata auth:submit e emite session:start quando der certo. */
export class LoginPage extends BaseElement {
  static initialData = {};

  constructor() {
    super();
    this.addEventListener('auth:submit', (event) => this.#submit(event.detail));
  }

  template() {
    return html`<mr-auth-template></mr-auth-template>`;
  }

  async #submit({ mode, values }) {
    const form = this.querySelector('mr-login-form');
    form.setBusy(true);
    form.showError('');
    try {
      if (mode === 'register') {
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        await api.register({ ...values, timezone });
      } else {
        await api.login(values);
      }
      this.emit('session:start');
    } catch (error) {
      form.showError(errorText(error));
    } finally {
      form.setBusy(false);
    }
  }
}

define('mr-login-page', LoginPage);
