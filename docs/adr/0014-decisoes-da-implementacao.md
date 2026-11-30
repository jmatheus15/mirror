# 0014 — Decisões menores tomadas durante a implementação

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O dono pediu que **todas** as decisões fossem documentadas. As decisões grandes têm ADR próprio; estas são as menores, tomadas ao implementar.

## Decisão

| # | Decisão | Motivo |
|---|---|---|
| 1 | `GET /api/dashboard` devolve `efforts` (XP por dificuldade) | O front mostrava "10 XP / 25 XP / 50 XP" fixos; agora a fonte é só `domain/game.js` (DRY) |
| 2 | Tarefas do mesmo milissegundo são ordenadas por `rowid` | A ordem pelo UUID era aleatória; achado por teste intermitente |
| 3 | Servidor escuta em `127.0.0.1` por padrão (`HOST` muda) | Não expor o app na rede por acidente |
| 4 | Postman usa `127.0.0.1` em vez de `localhost` | No Windows, `localhost` pode resolver para IPv6 (`::1`), onde o servidor não escuta |
| 5 | Templates são Web Components sem dados (`initialData = {}`) e os cartões recebem dados por `data-feed="dashboard"` | A página distribui um único objeto para todos os cartões (DRY) |
| 6 | O terminal recebe dados uma única vez | Re-renderizar apagaria o texto digitado |
| 7 | No celular, o terminal de tarefas aparece primeiro (`order: -1`) | Criar tarefa é a ação principal |
| 8 | Fontes mínimas de 10 px (antes 8–9 px) e cinzas mais claros para textos secundários | Legibilidade e contraste |
| 9 | Remover tarefa continua pedindo confirmação com `confirm()` nativo | KISS; acessível por padrão |
| 10 | O token fica em `localStorage` na chave `mirror.token` | Persistir a sessão ao recarregar (riscos no ADR 0006) |
| 11 | Barras de progresso usam `<progress>` nativo | `style="width:…"` é bloqueado pela CSP |
| 12 | Os testes de segurança foram validados com mutação: ao remover a proteção (path traversal, campos desconhecidos, escape HTML), os testes falham | Garantir que os testes realmente pegam a falha |
| 13 | `.claude/launch.json` versionado | Subir o preview do app no Claude Code com um clique |

## Consequências
Qualquer mudança nestes pontos deve atualizar esta tabela ou gerar um ADR novo.
