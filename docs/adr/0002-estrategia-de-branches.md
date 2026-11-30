# 0002 — Estratégia de branches: `main`, `backend`, `frontend`

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O dono do repositório pediu três ramos: `main`, `backend` e `frontend`. O front novo depende da API.

## Decisão
- `main`: versão estável e documentação (plano, `CLAUDE.md`, rules, ADRs).
- `backend`: criada a partir de `main`; contém `backend/`, `postman/` e o `package.json` da raiz.
- `frontend`: criada a partir de `backend` (precisa da API para rodar); contém `frontend/` e remove os arquivos antigos da raiz.
- Integração em `main` por merge `backend` → `main` e depois `frontend` → `main`, sempre com aprovação do dono do repositório.

## Alternativas consideradas
- Dois repositórios separados — duplica configuração e documentação (contra DRY).
- `frontend` a partir de `main` — o front não teria API para testar.

## Consequências
A `frontend` carrega os commits da `backend`. Correções no backend feitas durante o front vão para a `backend` e são trazidas para a `frontend` por merge.
