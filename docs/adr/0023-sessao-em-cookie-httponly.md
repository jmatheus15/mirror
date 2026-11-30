# 0023 — Sessão do navegador em cookie HttpOnly, com proteção CSRF

- **Status:** Aceita · substitui a parte de armazenamento do token do [ADR 0006](0006-autenticacao.md)
- **Data:** 2026-11-30

## Contexto
O ADR 0006 guardava o token no `localStorage`. Qualquer XSS conseguiria lê-lo e levar a sessão embora. A Fase 3 pediu sessão mais segura.

## Decisão
- Login e cadastro respondem com o cookie
  `mirror_session=<token>; Max-Age=604800; Path=/api; HttpOnly; SameSite=Strict` (e `Secure` quando a conexão é HTTPS: TLS direto ou `X-Forwarded-Proto: https` com `TRUST_PROXY=true`).
  - **HttpOnly:** JavaScript não lê o cookie; um XSS não consegue roubar a sessão.
  - **Path=/api:** o cookie só vai para a API, não para os arquivos estáticos.
- O front não guarda mais nada: o navegador envia o cookie sozinho. Para saber se há sessão, a página chama `GET /api/me` ao abrir.
- O **token continua no corpo** da resposta e o cabeçalho `Authorization: Bearer` continua aceito, com prioridade, para o Postman e outros clientes de API. A coleção Postman desliga o cookie (`disableCookies`).
- **CSRF:** com sessão por cookie, toda escrita (`POST`, `PATCH`, `PUT`, `DELETE`) exige o cabeçalho `Origin` igual ao `Host` do servidor (403 caso contrário). Somam-se a isso o `SameSite=Strict` e o `Content-Type: application/json` obrigatório, que obriga um preflight CORS que nunca é liberado (ADR 0008). Com Bearer não há CSRF, porque o navegador não envia o cabeçalho sozinho.
- Sair e excluir a conta apagam o cookie (`Max-Age=0`).

## Alternativas consideradas
- Token CSRF em formulário/cabeçalho — mais código; a checagem de Origin + SameSite resolve para uma API JSON de mesma origem.
- Parar de devolver o token no corpo — quebraria o Postman e clientes de API, sem ganho real: quem tem a senha consegue a sessão de qualquer jeito.

## Consequências
Requisições de escrita feitas "na mão" com o cookie (sem `Origin`) são recusadas; clientes de API devem usar Bearer. O teste de mutação confirmou que, sem a checagem de origem, os testes de CSRF falham.
