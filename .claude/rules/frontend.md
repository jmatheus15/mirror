---
paths:
  - "frontend/**"
---

# Regras do frontend

- Sem build e sem framework: HTML, CSS próprio e ES modules servidos pelo backend.
- Atomic Design: `atoms/` e `molecules/` são **funções puras** que devolvem `html\`...\``; `organisms/`, `templates/` e `pages/` são Web Components (light DOM) que herdam de `BaseElement` (ou `CardElement`).
- Prefixo `mr-` nos custom elements (`<mr-task-list>`).
- Componentes não chamam a API: emitem eventos (`this.emit('task:create', {...})`); a página trata, chama `api` e repassa os dados com `el.data = ...`.
- Estilo: só classes de `css/` e variáveis de `css/tokens.css`. Sem `style=` inline (a CSP bloqueia) e sem cores soltas.
- Acessibilidade: `<button>` para ações, `aria-label` em ícones, `aria-pressed` em seleção, foco visível, ações também no teclado e no toque.
- Textos em PT-BR.
- Testes em `frontend/test/` (`node --test`): funções puras, escape de XSS e o guarda de `innerHTML`.
