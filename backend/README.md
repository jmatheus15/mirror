# MIRROR — Backend

API REST em Node.js (≥ 22.13) com `node:http`, `node:crypto`, `node:test` e uma dependência: `@libsql/client` (Turso/SQLite).
Em produção roda como função serverless da Vercel (`api/index.js`) com banco Turso ([ADR 0026](../docs/adr/0026-vercel-e-turso.md)).
Decisões: [ADR 0003](../docs/adr/0003-backend-node-nativo.md) a [0008](../docs/adr/0008-mesma-origem.md) e [0026](../docs/adr/0026-vercel-e-turso.md).

## Rodar

```powershell
npm install          # uma vez
npm start            # http://127.0.0.1:3000 (API + front, SQLite local)
npm run test:backend # unitários, integração e segurança
npm run test:security
npm run backup       # cópia do banco em data/backups/ (mantém as 7 últimas)
```

| Variável | Padrão | Para que serve |
|---|---|---|
| `PORT` | `3000` | Porta HTTP |
| `HOST` | `127.0.0.1` | Interface; `0.0.0.0` expõe na rede |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | — | Banco Turso (na Vercel, criadas pela integração). Sem elas, usa `DB_FILE` |
| `DB_FILE` | `data/mirror.db` | Arquivo do SQLite local (`:memory:` nos testes/E2E) |
| `AUTH_RATE_LIMIT` | `10` | Tentativas de login/cadastro/senha/importação por IP a cada 15 min (contadas no banco) |
| `API_RATE_LIMIT` | `300` | Requisições à API por IP por minuto, em cada instância (memória) |
| `TRUST_PROXY` | `false` | Servidor local atrás de proxy: usa o IP real do `X-Forwarded-For` (na Vercel é sempre ligado) |
| `BACKUP_DIR` / `BACKUP_KEEP` | `data/backups` / `7` | Destino e quantidade de backups |

Deploy: [docs/DEPLOY.md](../docs/DEPLOY.md). Mudanças no banco: adicione uma migração em `src/db/database.js` ([ADR 0015](../docs/adr/0015-migracoes-versionadas.md)).

## Endpoints

Todas as respostas são JSON. Rotas com 🔒 exigem sessão: o cookie `mirror_session` (HttpOnly, definido no login/cadastro, usado pelo navegador) ou `Authorization: Bearer <token>` (Postman e outros clientes). Com cookie, toda escrita exige `Origin` do próprio site (CSRF, [ADR 0023](../docs/adr/0023-sessao-em-cookie-httponly.md)). POST/PATCH exigem `Content-Type: application/json` e corpo ≤ 10 KB. Campos não listados são recusados (400).

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| GET | `/api/health` | — | `200 {status}` |
| POST | `/api/auth/register` | `{name, email, password (8–128), timezone (IANA)}` | `201 {token, user}` · 409 e-mail já usado |
| POST | `/api/auth/login` | `{email, password}` | `200 {token, user}` · 401 · 429 |
| POST | `/api/auth/logout` 🔒 | — | `204` |
| GET | `/api/me` 🔒 | — | `200 {user}` |
| PATCH | `/api/me` 🔒 | `{name?, timezone?}` (ao menos um) | `200 {user}` · 409 fuso trocado há menos de 24 h |
| PUT | `/api/me/password` 🔒 | `{currentPassword, newPassword (8–128)}` | `204` (encerra as outras sessões) · 403 senha errada · 429 |
| DELETE | `/api/me` 🔒 | `{password}` | `204` (apaga conta, sessões e tarefas) · 403 · 429 |
| GET | `/api/me/export` 🔒 | — | `200` JSON como anexo `{format, version, exportedAt, user, habits[], tasks[]}` |
| POST | `/api/me/import` 🔒 | o JSON exportado (até 2 MB) | `200 {imported: {habits, tasks}}` · 409 conta com dados · 400 com o item inválido · 429 |
| GET | `/api/tasks?status=all\|pending\|completed&date=AAAA-MM-DD` 🔒 | — | `200 {date, tasks[]}` (hoje por padrão; `date` no passado = só leitura) · 400 data inválida ou futura |
| GET | `/api/history?days=7\|30\|90` 🔒 | — | `200 {from, to, days[], summary}` (padrão 30) |
| GET | `/api/habits` 🔒 | — | `200 {habits[], efforts}` |
| POST | `/api/habits` 🔒 | `{title, effort, weekdays? (0–6), time?, description?}` | `201 habit` · 409 acima de 20 hábitos |
| DELETE | `/api/habits/:id` 🔒 | — | `204` (tarefas já geradas ficam) · 404 |

Hábitos geram a tarefa do dia na primeira leitura de `/api/tasks`, `/api/dashboard` ou `/api/history` ([ADR 0020](../docs/adr/0020-habitos.md)).
| POST | `/api/tasks` 🔒 | `{title (1–120), effort: light\|medium\|heavy, time? (HH:MM), description? (até 500)}` | `201 task` |
| PATCH | `/api/tasks/:id` 🔒 | `{title?, completed?}` (ao menos um) | `200 task` · 404 · 409 tarefa de outro dia |
| DELETE | `/api/tasks/:id` 🔒 | — | `204` · 404 |
| GET | `/api/dashboard` 🔒 | — | `200 {user, date, efforts, today, progress, streak, bestStreak, week[], achievements[{code, name, hint, unlocked}], statistics}` |

Tarefa: `{id, title, effort, date, createdAt, completedAt, completed, quick, xp, earnedXp, habitId, time, description}`. A lista do dia traz primeiro as tarefas com horário, em ordem de horário; hábitos passam `time` e `description` para a tarefa que geram.
Erro: `{error, details?}` — nunca com stack trace.

## Estrutura

```
src/
  server.js            entrada: lê variáveis de ambiente e sobe o servidor
  app.js               createApp(): monta rotas e trata erros
  http/                errors (HttpError + filhas), router, body, validate, respond, rate-limit, static
  modules/auth/        cadastro, login, sessões
  modules/tasks/       CRUD de tarefas
  modules/dashboard/   painel (usa domain/game.js)
  domain/game.js       regras de jogo puras
  db/database.js       migrações (tabela _schema_version) e abertura do banco (libsql)
  db/backup.js         backup com VACUUM INTO (também é o script do npm run backup)
  security/            senha (scrypt) e tokens
test/
  unit/  integration/  security/  helpers.js
```

## Postman

Importe `postman/mirror.postman_collection.json` e `postman/mirror.postman_environment.json`, suba o servidor e rode a coleção pelo Collection Runner ([ADR 0012](../docs/adr/0012-postman.md)).
