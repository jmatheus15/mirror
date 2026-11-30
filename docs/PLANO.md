# Plano de correção e evolução do MIRROR

Data: 2026-11-30 · Decisões detalhadas em [`docs/adr/`](adr/README.md).

## 1. Diagnóstico (estado em `main`, commit e71f3e2)

| # | Problema | Causa | Correção planejada | Onde |
|---|---|---|---|---|
| 1 | Painel não carrega em servidor Linux | `index.html` chama `scriptS.js`, arquivo é `scripts.js` | Front reescrito em `frontend/`, com caminhos testados | frontend |
| 2 | Dados só no `localStorage` | Não há backend | API Node + SQLite, com contas de usuário | backend |
| 3 | "Metas alcançadas" sempre 0 | Contador nunca incrementado | Valor **derivado**: nº de dias de sucesso | backend ([ADR 0005](adr/0005-regras-no-servidor-estado-derivado.md)) |
| 4 | `markNotDone` sem uso | Código morto | Removido ([ADR 0013](adr/0013-mudancas-de-comportamento.md)) | backend |
| 5 | Lixeira some no celular / invisível no teclado | CSS `display:none` < 640 px e `opacity:0` sem `:focus` | Botão visível em toque e em `:focus-visible` | frontend |
| 6 | Streak zera à tarde | Diferença calculada a partir do horário atual | Cálculo só com datas `AAAA-MM-DD` no fuso do usuário | backend ([ADR 0007](adr/0007-hoje-no-fuso-do-usuario.md)) |
| 7 | Desmarcar após subir de nível não desce o nível | XP guardado "por nível" | Guardar só o XP total; nível é derivado | backend |
| 8 | Regras de XP no navegador (dá para trapacear) | Toda lógica no cliente | Regras no servidor; cliente só exibe | backend |
| 9 | Textos PT-BR/PT-PT misturados | — | Textos revisados em PT-BR | frontend |
| 10 | Tailwind via CDN, impede CSP estrita | Script externo que injeta estilos | CSS próprio com tokens ([ADR 0010](adr/0010-css-proprio-e-csp.md)) | frontend |
| 11 | Restos do nome antigo ("Duelo do Tempo") | — | Removidos | frontend |

## 2. Fases e branches ([ADR 0002](adr/0002-estrategia-de-branches.md))

| Fase | Branch | Entregas | Pronto quando |
|---|---|---|---|
| 0 | `main` | Este plano, `CLAUDE.md`, `.claude/rules/`, ADRs | Documentos revisados |
| 1 | `backend` | API REST, SQLite, auth, regras de jogo, testes unitários, de integração e de segurança, coleção Postman | `npm test` verde e coleção Postman passando |
| 2 | `frontend` (a partir de `backend`) | Front em Atomic Design consumindo a API, testes de XSS e de componentes | `npm test` verde e fluxo completo no navegador |
| 3 | `main` | Merge das branches (com aprovação do dono do repositório) | — |

## 2.1 Evolução — Fase 1: fundação (2026-11-30)

| Item | Entrega | ADR |
|---|---|---|
| CI | `.github/workflows/ci.yml` (Node 22 e 24) + proteção da `main` | [0016](adr/0016-ci-e-protecao-da-main.md) |
| Migrações | `MIGRATIONS` + `PRAGMA user_version`, transação por migração | [0015](adr/0015-migracoes-versionadas.md) |
| Deploy | [docs/DEPLOY.md](DEPLOY.md), `TRUST_PROXY`, HSTS, desligamento limpo | [0017](adr/0017-deploy-atras-de-proxy.md) |
| Backup | `npm run backup` (`VACUUM INTO`, mantém 7) | [0017](adr/0017-deploy-atras-de-proxy.md) |

## 2.2 Evolução — Fase 2: produto (concluída)

| Item | Situação | ADR |
|---|---|---|
| Perfil: nome, fuso (1×/24 h), senha, excluir conta | ✅ Feito | [0018](adr/0018-perfil-conta-e-edicao.md) |
| Editar o título da tarefa | ✅ Feito | [0018](adr/0018-perfil-conta-e-edicao.md) |
| Histórico de dias anteriores e gráfico | ✅ Feito | [0019](adr/0019-historico.md) |
| Hábitos (tarefas recorrentes) | ✅ Feito | [0020](adr/0020-habitos.md) |
| Exportar/importar dados (JSON) | ✅ Feito | [0021](adr/0021-exportar-importar.md) |
| Mais conquistas | ✅ Feito | [0022](adr/0022-conquistas.md) |

## 2.3 Evolução — Fase 3: maturidade (concluída)

| Item | Situação | ADR |
|---|---|---|
| Sessão em cookie HttpOnly + proteção CSRF | ✅ Feito | [0023](adr/0023-sessao-em-cookie-httponly.md) |
| Fontes locais e CSP sem hosts externos | ✅ Feito | [0024](adr/0024-fontes-locais-e-pwa.md) |
| PWA (instalável, abre offline) | ✅ Feito | [0024](adr/0024-fontes-locais-e-pwa.md) |
| Auditoria de acessibilidade + teste de contraste | ✅ Feito | [0025](adr/0025-acessibilidade-e-e2e.md) |
| Testes E2E (Playwright) no CI | ✅ Feito | [0025](adr/0025-acessibilidade-e-e2e.md) |

Ideias para depois: editar hábito, recuperação de senha por e-mail, resumo por dia no banco quando os dados crescerem, actions do CI fixadas por SHA.

## 3. Arquitetura alvo

```
Navegador ──(mesma origem, JSON + Bearer)──► Node.js (node:http)
  frontend/  (estático, servido pelo backend)       ├─ http/      roteador, erros, headers, limites
  ├─ atoms/ molecules/  → funções puras            ├─ modules/   auth, tasks, dashboard
  ├─ organisms/ templates/ pages/ → Web Components ├─ domain/    regras de jogo (puras)
  └─ core/  BaseElement, html``, api               └─ db/        SQLite (node:sqlite)
```

## 4. Segurança — ataques cobertos por testes ([ADR 0011](adr/0011-seguranca-e-testes-de-regressao.md))

SQL injection · XSS armazenado · IDOR / controle de acesso · autenticação quebrada (sem token, token inválido, expirado, logout) · força bruta (rate limit) · enumeração de usuários · senha fraca e armazenamento de senha · mass assignment · payload gigante · JSON malformado e vazamento de stack trace · Content-Type errado · prototype pollution · path traversal nos arquivos estáticos · clickjacking e headers de segurança · CORS · método HTTP não permitido.
