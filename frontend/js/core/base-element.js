import { html } from './html.js';

/** Registra o custom element uma única vez (módulos podem ser importados por vários arquivos). */
export function define(name, ElementClass) {
  if (!customElements.get(name)) customElements.define(name, ElementClass);
}

/**
 * Base de todos os Web Components (organismos, templates e páginas).
 * Guarda os dados, renderiza com html`` e emite eventos. As filhas só implementam template().
 */
export class BaseElement extends HTMLElement {
  /** Dados usados antes de `data` ser definido. null = esperar os dados. */
  static initialData = null;

  #data;

  get data() {
    return this.#data ?? this.constructor.initialData;
  }

  set data(value) {
    this.#data = value;
    this.render();
  }

  connectedCallback() {
    if (!this.hasRendered) this.render();
  }

  template() {
    return html``;
  }

  // Único lugar do front que escreve innerHTML; o conteúdo sempre vem de html`` (escapado).
  render() {
    this.innerHTML = String(this.template(this.data));
    this.hasRendered = true;
  }

  emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
  }

  /** Escuta eventos de filhos por seletor; continua valendo depois de cada render. */
  on(type, selector, handler) {
    this.addEventListener(type, (event) => {
      const target = event.target.closest(selector);
      if (target && this.contains(target)) handler(target, event);
    });
  }
}
