---
paths:
  - "backend/**"
  - "postman/**"
---

# Regras do backend

- Node.js ≥ 22.13, ES modules. Única dependência de runtime: `@libsql/client` (Turso, ADR 0026). Não adicionar outras sem ADR. Testes com `node:test` e `node:assert/strict`.
- Banco sempre **assíncrono**: `await db.get/all/run(sql, [args])` e `db.batch([[sql, args], ...])` para tudo-ou-nada. SQL só com `?`.
- Nada de estado em memória que precise valer entre requisições (a Vercel tem várias instâncias): use o banco, como o `DbRateLimiter`.
- Camadas (cada uma só chama a de baixo):
  - `http/` — roteador, leitura de corpo, respostas, headers, rate limit, erros (`HttpError` e filhas).
  - `modules/<recurso>/` — `routes.js` (HTTP → serviço) e `service.js` (casos de uso + SQL do recurso).
  - `domain/` — regras de jogo **puras** (sem banco, sem HTTP, sem `Date.now()` direto: receber `now`/`today`).
  - `db/` — conexão e schema. `security/` — senha e tokens.
- `createApp({ db, now, ... })` recebe dependências por parâmetro para os testes injetarem banco em memória e relógio.
- Respostas sempre JSON (`sendJson`), erros sempre por `throw new XxxError(...)`.
- Datas de tarefa são strings `AAAA-MM-DD` no fuso do usuário; timestamps são milissegundos (`INTEGER`).
- Novo endpoint ⇒ teste de integração + casos de segurança + requisição na coleção Postman.
