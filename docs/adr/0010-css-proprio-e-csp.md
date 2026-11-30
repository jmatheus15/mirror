# 0010 — Remover Tailwind CDN; CSS próprio com tokens e CSP estrita

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O Tailwind via CDN é um script de terceiros que gera CSS em tempo real. Ele impede uma Content Security Policy estrita e o próprio Tailwind não recomenda o CDN em produção.

## Decisão
- CSS próprio em `frontend/css/`, na ordem do Atomic Design: `tokens.css` → `base.css` → `atoms.css` → `molecules.css` → `organisms.css` → `templates.css`, carregados pelo `index.html`.
- Cores, fontes e espaços só via variáveis de `tokens.css` (paleta original: `#090A0F`, `#00A3FF`…).
- CSP enviada pelo servidor: `default-src 'self'`; scripts só do próprio site; estilos do site e do Google Fonts; `frame-ancestors 'none'`. Sem `style=` e sem scripts inline.

## Consequências
Visual mantido, sem dependência externa de JavaScript. Larguras dinâmicas (barras de progresso) usam o elemento nativo `<progress>`, já que `style=` é bloqueado. As fontes ainda vêm do Google Fonts (liberado na CSP); dá para hospedá-las localmente depois.
