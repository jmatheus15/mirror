# 0026 — Produção na Vercel com banco Turso

- **Status:** Aceita · substitui o banco local do [ADR 0004](0004-sqlite.md), o `PRAGMA user_version` do [ADR 0015](0015-migracoes-versionadas.md) e a plataforma do [ADR 0017](0017-deploy-atras-de-proxy.md); abre exceção de runtime ao [ADR 0003](0003-backend-node-nativo.md)
- **Data:** 2026-11-30

## Contexto
O dono pediu o app no ar "igual ao Doulos": Vercel, banco criado pela integração da própria Vercel e deploy a cada push na `main`. A Vercel roda o backend como **funções serverless**: sem processo sempre ligado, sem disco permanente e com várias instâncias ao mesmo tempo. O SQLite em arquivo (`node:sqlite`) não sobrevive nesse modelo.

## Decisão

### Banco: Turso (SQLite na nuvem)
- Escolhido entre as opções da integração da Vercel por manter o **mesmo SQL**, as mesmas migrações e os mesmos testes. A alternativa era reescrever tudo para MongoDB.
- Cliente `@libsql/client`, a **primeira dependência de runtime**:
  - Na Vercel: o cliente só HTTP (`@libsql/client/web`), sem módulo nativo.
  - Localmente e nos testes: o cliente com SQLite embutido (`file:` ou `:memory:`). Não é preciso conta nem rede para desenvolver.
- Variáveis `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN`, injetadas pela integração.
- Todo acesso ao banco virou **assíncrono**, com quatro operações (`get`, `all`, `run`, `batch`). As regras de negócio (`domain/`) não mudaram.
- **Transações** = `batch` atômico do Turso: migrações, importação, trocar senha e excluir conta.

### Migrações
- No Turso Cloud o `PRAGMA user_version` é somente leitura. A versão passou para a tabela `_schema_version`, como recomenda a documentação do Turso.
- Bancos locais antigos herdam a versão do `PRAGMA` na primeira abertura.
- Cada migração virou uma lista de comandos aplicada num lote atômico. O SQL das migrações 1–3 é o mesmo, só separado.
- **Migração 4**: tabela `rate_limits`.

### Integridade sem depender de PRAGMA
- `PRAGMA foreign_keys` não é garantido numa conexão HTTP. Por isso, excluir a conta apaga sessões, tarefas, hábitos e usuário explicitamente, num lote atômico. Excluir hábito também desliga as tarefas explicitamente.
- O `ON DELETE` do schema continua lá como segunda proteção.

### Rate limit
- O limite de **login, senha e importação** vai para o banco (`DbRateLimiter`, filha de `RateLimiter`). Ele conta com um único `INSERT … ON CONFLICT … RETURNING`, que é atômico, e vale para todas as instâncias.
- O limite geral da API continua na memória de cada instância. Contra abuso grosseiro basta, e evita uma consulta a mais por requisição.

### Vercel
- `api/index.js` é a única função e atende todo `/api/*`.
  - O `vercel.json` reescreve `/api/<rota>` para `/api?__route=<rota>`, e a função reconstrói o caminho original. Também funciona se a Vercel já entregar o caminho original.
  - App e banco são abertos uma vez por instância (`globalThis`, como o singleton do Doulos).
  - Se abrir o banco falhar, responde 503 e tenta de novo na próxima requisição.
- O front é servido pela própria Vercel a partir de `frontend/`, sem build.
- `trustProxy` fica sempre ligado, porque a Vercel sempre está na frente e escreve `X-Forwarded-For`/`X-Forwarded-Proto`. O cookie sai com `Secure`.
- Os cabeçalhos de segurança dos arquivos estáticos ficam no `vercel.json`. Um teste garante que são **idênticos** aos do servidor (DRY).
- Deploy: a `main` publica em produção. Os PRs ganham uma URL de preview.

### O que continua
`npm start` roda localmente como antes, agora com SQLite via libsql em `data/mirror.db`. Testes e E2E não precisam de conta nem de rede.

## Alternativas consideradas
- MongoDB Atlas (igual ao Doulos) — reescrever toda a camada de dados e as migrações; mais risco.
- Neon (Postgres) — trocar o dialeto de SQL.
- Render/Railway com disco — nenhuma mudança de código, mas pago; o dono preferiu a Vercel.

## Consequências
- Cada requisição fala com o banco pela rede: um pouco mais de latência que o arquivo local.
- `npm run backup` passa a ser só para o banco local. No Turso, o backup é a restauração para um ponto no tempo do próprio Turso.
- O CI passou a rodar `npm ci` antes dos testes.
