import { html } from '../core/html.js';
import { BaseElement, define } from '../core/base-element.js';
import { button } from '../atoms/button.js';
import { icon } from '../atoms/indicator.js';
import { caption, label } from '../atoms/text.js';
import { formField, selectField } from '../molecules/form-field.js';

function timeZones(current) {
  const all = Intl.supportedValuesOf?.('timeZone') ?? [];
  return all.includes(current) ? all : [current, ...all];
}

/**
 * Diálogo de perfil (<dialog> nativo: foco preso, Esc fecha, acessível).
 * Emite: profile:save { name, timezone } · profile:password { currentPassword, newPassword } ·
 * profile:export · profile:import { file } · profile:delete { password }.
 */
export class ProfileDialog extends BaseElement {
  static initialData = { user: null };

  constructor() {
    super();
    this.on('click', '[data-action="close"]', () => this.close());
    this.on('click', '[data-action="export"]', () => this.emit('profile:export'));
    this.on('submit', 'form[data-form]', (form, event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form)); // no import, values.file é o File escolhido
      if (form.dataset.form === 'delete' && !confirm('Excluir a conta e todas as tarefas? Isso não tem volta.')) return;
      this.showMessage('');
      this.emit(`profile:${form.dataset.form}`, values);
    });
  }

  template({ user }) {
    return html`
      <dialog class="dialog" aria-labelledby="profile-title">
        ${user ? html`
          <section class="card dialog__card">
            <header class="dialog__header">
              <h2 class="label" id="profile-title">PERFIL</h2>
              ${button({ variant: 'icon', action: 'close', ariaLabel: 'Fechar perfil', content: icon('close') })}
            </header>
            <p class="dialog__message" data-role="message" role="status"></p>

            <form class="stack" data-form="save">
              ${label('DADOS')}
              ${formField({ text: 'Nome', name: 'name', id: 'profile-name', value: user.name, autocomplete: 'name', required: true, maxlength: 60 })}
              ${selectField({ text: 'Fuso horário', name: 'timezone', id: 'profile-timezone', options: timeZones(user.timezone), selected: user.timezone })}
              ${caption('O fuso define o que é "hoje" e só pode ser trocado uma vez a cada 24 horas.')}
              ${button({ type: 'submit', variant: 'system', text: 'SALVAR DADOS' })}
            </form>

            <form class="stack dialog__section" data-form="password">
              ${label('SENHA')}
              ${formField({ text: 'Senha atual', name: 'currentPassword', id: 'profile-current', type: 'password', autocomplete: 'current-password', required: true, maxlength: 128 })}
              ${formField({ text: 'Nova senha', name: 'newPassword', id: 'profile-new', type: 'password', autocomplete: 'new-password', required: true, minlength: 8, maxlength: 128 })}
              ${caption('As outras sessões abertas serão encerradas.')}
              ${button({ type: 'submit', variant: 'system', text: 'TROCAR SENHA' })}
            </form>

            <div class="stack dialog__section">
              ${label('SEUS DADOS')}
              ${caption('Baixe tudo em JSON. Importar só funciona numa conta sem tarefas nem hábitos.')}
              ${button({ variant: 'system', action: 'export', text: 'BAIXAR MEUS DADOS (JSON)' })}
              <form class="stack" data-form="import">
                ${formField({ text: 'Arquivo para importar', name: 'file', id: 'profile-import', type: 'file', accept: 'application/json,.json', required: true })}
                ${button({ type: 'submit', variant: 'system', text: 'IMPORTAR' })}
              </form>
            </div>

            <form class="stack dialog__section dialog__section--danger" data-form="delete">
              ${label('EXCLUIR CONTA')}
              ${caption('Apaga a conta e todas as tarefas. Não tem volta.')}
              ${formField({ text: 'Confirme com sua senha', name: 'password', id: 'profile-delete', type: 'password', autocomplete: 'current-password', required: true, maxlength: 128 })}
              ${button({ type: 'submit', variant: 'danger', text: 'EXCLUIR MINHA CONTA' })}
            </form>
          </section>` : ''}
      </dialog>`;
  }

  open(user) {
    this.data = { user };
    this.querySelector('dialog').showModal();
  }

  close() {
    this.querySelector('dialog')?.close();
  }

  /** Mensagem no topo do diálogo; isError pinta de vermelho. */
  showMessage(text, isError = false) {
    const message = this.querySelector('[data-role="message"]');
    if (!message) return;
    message.textContent = text;
    message.classList.toggle('is-error', isError);
  }

  resetForm(name) {
    this.querySelector(`form[data-form="${name}"]`)?.reset();
  }
}

define('mr-profile-dialog', ProfileDialog);
