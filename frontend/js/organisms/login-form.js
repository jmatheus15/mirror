import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import { button } from '../atoms/button.js';
import { dot } from '../atoms/indicator.js';
import { caption } from '../atoms/text.js';
import { formField } from '../molecules/form-field.js';

const MODES = {
  login: { title: 'Entrar', submit: 'ENTRAR', switchText: 'Não tem conta? Criar conta', other: 'register' },
  register: { title: 'Criar conta', submit: 'CRIAR CONTA', switchText: 'Já tem conta? Entrar', other: 'login' },
};

/** Formulário de login/cadastro. Emite: auth:submit { mode, values }. */
export class LoginForm extends BaseElement {
  static initialData = { mode: 'login' };

  constructor() {
    super();
    this.on('click', '[data-action="switch-mode"]', () => {
      this.data = { mode: MODES[this.data.mode].other };
    });
    this.on('submit', 'form', (form, event) => {
      event.preventDefault();
      this.emit('auth:submit', { mode: this.data.mode, values: Object.fromEntries(new FormData(form)) });
    });
  }

  template({ mode }) {
    const copy = MODES[mode];
    const isRegister = mode === 'register';
    return html`
      <section class="card auth-card">
        <p class="brand">${dot('pulse')}<span class="brand__name">MIRROR</span></p>
        <h1 class="auth-card__title">${copy.title}</h1>
        ${caption('Seu dia, refletido em números.')}
        <form class="stack">
          ${isRegister ? formField({ text: 'Nome', name: 'name', autocomplete: 'name', required: true, maxlength: 60 }) : ''}
          ${formField({ text: 'E-mail', name: 'email', type: 'email', autocomplete: 'email', required: true, maxlength: 254 })}
          ${formField({
            text: isRegister ? 'Senha (mínimo de 8 caracteres)' : 'Senha',
            name: 'password',
            type: 'password',
            autocomplete: isRegister ? 'new-password' : 'current-password',
            required: true,
            minlength: isRegister ? 8 : undefined,
            maxlength: 128,
          })}
          <p class="form-error" data-role="error" role="alert"></p>
          ${button({ type: 'submit', variant: 'system', text: copy.submit })}
        </form>
        ${button({ variant: 'link', action: 'switch-mode', text: copy.switchText })}
      </section>`;
  }

  showError(message) {
    const el = this.querySelector('[data-role="error"]');
    if (el) el.textContent = message;
  }

  setBusy(busy) {
    const submit = this.querySelector('button[type="submit"]');
    if (submit) submit.disabled = busy;
  }
}

define('mr-login-form', LoginForm);
