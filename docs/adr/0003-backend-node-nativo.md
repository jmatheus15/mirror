# 0003 — Backend em Node.js usando só módulos nativos

- **Status:** Aceita · exceções: Playwright (dev, [ADR 0025](0025-acessibilidade-e-e2e.md)) e cliente do Turso (runtime, [ADR 0026](0026-vercel-e-turso.md))
- **Data:** 2026-11-30

## Contexto
O projeto é pequeno, didático e já é todo JavaScript. Cada dependência é superfície de ataque (cadeia de suprimentos) e manutenção.

## Decisão
Node.js ≥ 22.13 com `node:http` (servidor), `node:sqlite` (banco), `node:crypto` (senhas e tokens) e `node:test` (testes). Zero dependências de runtime e de desenvolvimento. Roteador, leitura de corpo e rate limit são helpers próprios de poucas linhas em `backend/src/http/`.

## Alternativas consideradas
- Express/Fastify — resolveriam roteamento, mas trazem dezenas de pacotes para algo que cabe em ~40 linhas.
- Python/FastAPI — segunda linguagem no projeto sem ganho real.

## Consequências
- `npm install` não é necessário; só `npm start` e `npm test`.
- Exige Node ≥ 22.13 (`node:sqlite` sem flag). Registrado em `engines` no `package.json`.
- Helpers próprios precisam de testes (feitos em `backend/test/`).
