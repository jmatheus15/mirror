# 0012 — API testada com coleção Postman versionada

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O dono quer testar as chamadas da API pelo Postman.

## Decisão
`postman/mirror.postman_collection.json` (formato v2.1) e `postman/mirror.postman_environment.json` (`baseUrl = http://localhost:3000`). As requisições têm scripts de teste (`pm.test`) e salvam `token` e `taskId` em variáveis, então a coleção roda inteira, em ordem, pelo Collection Runner. Uma pasta "Segurança" repete ataques básicos.

## Consequências
A coleção cria um usuário novo a cada execução (e-mail aleatório). Rodar muitas vezes seguidas pode esbarrar no rate limit de login (ADR 0006): aguarde 15 min ou suba o servidor com `AUTH_RATE_LIMIT` maior.
