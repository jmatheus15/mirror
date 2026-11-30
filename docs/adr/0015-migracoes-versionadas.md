# 0015 — Migrações de banco versionadas com `PRAGMA user_version`

- **Status:** Aceita · a versão saiu do `PRAGMA user_version` para a tabela `_schema_version` ([ADR 0026](0026-vercel-e-turso.md))
- **Data:** 2026-11-30

## Contexto
O schema era criado com `CREATE TABLE IF NOT EXISTS`. Isso não altera tabelas que já existem: a primeira funcionalidade que precisasse de uma coluna nova quebraria todo banco já criado.

## Decisão
- `MIGRATIONS` em `backend/src/db/database.js` é uma lista de SQL em ordem; a posição + 1 é a versão.
- A versão aplicada fica em `PRAGMA user_version` (nativo do SQLite, sem tabela extra).
- Ao abrir o banco, as migrações pendentes rodam, **cada uma numa transação**: se falhar, nada daquela migração fica pela metade e a versão não muda.
- A migração 1 é o schema atual com `IF NOT EXISTS`, para que bancos criados antes desta decisão (versão 0 com tabelas) subam sem erro.
- Banco com versão maior que a do código: o servidor se recusa a subir (protege contra rollback de deploy).
- **Regra:** migração publicada nunca é editada; mudança nova = item novo no fim da lista, com teste.

## Alternativas consideradas
- Biblioteca de migrações (Knex, Umzug) — dependência para ~20 linhas (contra ADR 0003).
- Tabela `schema_migrations` — mais flexível, mas `user_version` já resolve um histórico linear (KISS).

## Consequências
Migrações são só "para frente": voltar exige restaurar backup ([docs/DEPLOY.md](../DEPLOY.md)). Testes em `backend/test/unit/database.test.js`.
