# 0004 — SQLite como banco de dados

- **Status:** Aceita · criação do schema complementada pelo [ADR 0015](0015-migracoes-versionadas.md); em produção o SQLite é o Turso ([ADR 0026](0026-vercel-e-turso.md))
- **Data:** 2026-11-30

## Contexto
Uso pessoal ou de poucas pessoas. Precisamos de persistência real, consultas com parâmetros e testes rápidos.

## Decisão
SQLite via `node:sqlite`, em `data/mirror.db` (pasta fora do git). Nos testes, banco `:memory:` novo por teste. Schema criado em `backend/src/db/database.js` com `CREATE TABLE IF NOT EXISTS`; chaves estrangeiras ligadas (`PRAGMA foreign_keys = ON`).

Tabelas: `users`, `sessions` (hash do token + expiração) e `tasks` (com exclusão lógica `deleted_at`). IDs de tarefa são UUID v4 (não dá para "chutar" o próximo).

## Alternativas consideradas
- PostgreSQL — exige servidor separado; sem necessidade nesta escala.
- Arquivo JSON — sem transações nem consultas seguras.

## Consequências
Um único processo escreve no banco, o que é suficiente aqui. Migrar para Postgres no futuro exige trocar só `db/` e os `service.js`.
