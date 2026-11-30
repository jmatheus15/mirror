# MIRROR — guia para o Claude

Painel pessoal de produtividade gamificado: tarefas do dia viram XP, níveis, streak e conquistas.
Plano em [docs/PLANO.md](docs/PLANO.md). Decisões em [docs/adr/](docs/adr/README.md). Regras em [.claude/rules/](.claude/rules/).

## Stack

- **Backend:** Node.js ≥ 22.13 com módulos nativos (`node:http`, `node:crypto`, `node:test`). Única dependência de runtime: `@libsql/client` (Turso). ([ADR 0003](docs/adr/0003-backend-node-nativo.md), [ADR 0026](docs/adr/0026-vercel-e-turso.md))
- **Banco:** SQLite. Produção: Turso (`TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN`). Local: `data/mirror.db`. Testes: `:memory:`. Todo acesso é assíncrono (`db.get/all/run/batch`). ([ADR 0026](docs/adr/0026-vercel-e-turso.md))
- **Produção:** Vercel, em https://mirror-lovat-psi.vercel.app. Front estático de `frontend/`; API na função `api/index.js`; `main` publica sozinha. ([docs/DEPLOY.md](docs/DEPLOY.md))
- **Frontend:** HTML + CSS próprio + JavaScript (ES modules), sem build. Atomic Design com Web Components. ([ADR 0009](docs/adr/0009-frontend-atomic-design.md))
- **API:** REST/JSON em `/api/*`. O navegador usa o cookie HttpOnly `mirror_session` (escritas exigem `Origin` do próprio site); clientes de API usam `Authorization: Bearer <token>`. O backend também serve o front (mesma origem). ([ADR 0008](docs/adr/0008-mesma-origem.md), [ADR 0023](docs/adr/0023-sessao-em-cookie-httponly.md))

## Estrutura

```
backend/src/      server.js (entrada) · app.js (monta rotas) · http/ · modules/ · domain/ · db/ · security/
backend/test/     unit/ · integration/ · security/
frontend/         index.html · css/ · js/{core,atoms,molecules,organisms,templates,pages}/ · test/
postman/          coleção e ambiente para testar a API
docs/             PLANO.md · adr/ · DOCUMENTACAO.md · ROTEIRO_VIDEO.md · AVALIACAO.md (teste do protótipo)
```

## Comandos

```powershell
npm install        # uma vez (cliente do Turso e Playwright)
npm start          # sobe a API e o front em http://localhost:3000
npm test           # todos os testes (node --test)
npm run test:security
npm run backup     # cópia do banco em data/backups/
npm run test:e2e   # E2E no Chromium (antes: npm install e npx playwright install chromium)
```

CI: `.github/workflows/ci.yml` roda `npm test` (Node 22 e 24) e os E2E (Playwright, única dependência, só de desenvolvimento) em todo PR. Deploy: [docs/DEPLOY.md](docs/DEPLOY.md).

## Como trabalhar aqui

1. **Branches:** `main` (estável e docs), `backend`, `frontend`. Nunca commitar direto em `main` código de app. ([ADR 0002](docs/adr/0002-estrategia-de-branches.md))
2. **Toda funcionalidade nova vem com teste**, e todo endpoint novo ganha casos na suíte de segurança (`backend/test/security/`). Fluxo novo de tela ganha um caso em `e2e/`. Sem teste, não está pronta.
3. **Toda decisão de arquitetura vira um ADR** em `docs/adr/` (copie `0000-template.md`, próximo número livre, atualize o índice).
4. **Mudou o banco?** Nova migração (lista de comandos) no fim de `MIGRATIONS` (`backend/src/db/database.js`), nunca editar uma existente. Exclusões em cascata são explícitas num `db.batch`, não confie em `PRAGMA foreign_keys` (Turso). ([ADR 0015](docs/adr/0015-migracoes-versionadas.md), [ADR 0026](docs/adr/0026-vercel-e-turso.md))
5. **Regras de negócio só no servidor** (`backend/src/domain/`). O front apenas exibe. ([ADR 0005](docs/adr/0005-regras-no-servidor-estado-derivado.md))
6. **Princípios:** Atomic Design, herança onde há "é um", DRY, KISS. Detalhes em [.claude/rules/principios.md](.claude/rules/principios.md).
7. Textos da interface em **português do Brasil**.
