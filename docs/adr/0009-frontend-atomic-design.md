# 0009 — Front em Atomic Design: funções puras + Web Components com herança

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O front original era um único `index.html` de 800 linhas e um `scripts.js` com renderização por `innerHTML` espalhada. O dono pediu Atomic Design, herança, DRY e KISS, sem perder a leveza (sem build).

## Decisão
- **Átomos e moléculas**: funções puras em `js/atoms/` e `js/molecules/` que devolvem ``html`...` ``. São testáveis no Node e escapam tudo por padrão.
- **Organismos, templates e páginas**: Web Components (custom elements, light DOM, prefixo `mr-`).
- **Herança**: `BaseElement extends HTMLElement` (dados, render, eventos) → `CardElement extends BaseElement` (moldura de cartão HUD com rótulo, subtítulo e código) → cada cartão (`PerformanceCard`, `TelemetryCard`, …) só implementa `body()`.
- **Fluxo de dados**: a página busca na API e entrega `el.data = ...`; componentes emitem eventos (`task:create`, `task:toggle`, `task:delete`, `filter:change`) e nunca chamam a API.
- Sem roteador: `main.js` mostra login ou painel conforme existir token.

## Alternativas consideradas
- React/Vue — exigiria build e dependências; desproporcional ao tamanho do app.
- Tudo como custom element, até botões — perde a semântica nativa de `<button>` e complica sem ganho (contra KISS).
- Shadow DOM — isolaria o CSS e impediria compartilhar os tokens e classes atômicas.

## Consequências
Re-render troca o HTML interno do componente; por isso o campo de texto do terminal fica num organismo que não re-renderiza com os dados.
