import { html } from '../core/html.js';
import { define } from '../core/base-element.js';
import { AppPage } from '../core/app-page.js';
import { api } from '../core/session.js';
import '../templates/habits-template.js';

/** Hábitos (ADR 0020): criar e excluir. */
export class HabitsPage extends AppPage {
  static page = 'habits';

  #formReady = false;

  constructor() {
    super();
    this.addEventListener('habit:create', ({ detail }) => this.run(async () => {
      await api.createHabit(detail);
      this.querySelector('mr-habit-form').reset();
    }));
    this.addEventListener('habit:delete', ({ detail }) => this.run(() => api.deleteHabit(detail.id)));
  }

  content() {
    return html`<mr-habits-template></mr-habits-template>`;
  }

  async refresh() {
    const [user, { habits, efforts }] = await Promise.all([api.me(), api.habits()]);
    this.setHeader(user.name);
    this.querySelector('mr-habit-list').data = { habits };
    if (!this.#formReady) {
      // Só uma vez: re-renderizar o formulário apagaria o que foi digitado.
      this.querySelector('mr-habit-form').data = { efforts };
      this.#formReady = true;
    }
  }
}

define('mr-habits-page', HabitsPage);
