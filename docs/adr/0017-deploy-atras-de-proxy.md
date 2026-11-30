# 0017 — Deploy como serviço Node atrás de proxy, com HSTS e backup

- **Status:** Substituída pelo [ADR 0026](0026-vercel-e-turso.md) quanto à plataforma; HSTS e IP atrás de proxy continuam valendo
- **Data:** 2026-11-30

## Contexto
O app só rodava no PC do dono. Plataformas de hospedagem (Render, Railway, Fly.io) colocam um proxy com HTTPS na frente do app. Isso afeta o rate limit: o socket passa a mostrar o IP do proxy para todo mundo.

## Decisão
1. **Deploy como serviço Node** (start `npm start`), sem Docker: não há build nem dependências, e um Dockerfile não testado seria mais um ponto de falha. Guia em [docs/DEPLOY.md](../DEPLOY.md).
2. **`TRUST_PROXY=true`** faz o rate limit usar o **último** item de `X-Forwarded-For` (o que o proxy acrescenta). Itens anteriores são escritos pelo cliente e ignorados. Desligado por padrão: sem proxy, o header seria forjável.
3. **HSTS** (`max-age` de 1 ano) em toda resposta. Navegadores ignoram o header em HTTP puro, então não atrapalha o `localhost`.
4. **Desligamento limpo**: em `SIGTERM`/`SIGINT` o servidor termina as requisições e fecha o banco.
5. **Backup** com `npm run backup` (`VACUUM INTO`, funciona com o servidor ligado), mantendo as 7 cópias mais recentes.
6. O caminho padrão do banco (`DEFAULT_DB_FILE`) fica num lugar só, usado pelo servidor e pelo backup (DRY).

## Alternativas consideradas
- Confiar no primeiro item de `X-Forwarded-For` — erro comum: o cliente controla esse valor e burlaria o rate limit (há teste de regressão para isso).
- Backup com a API `backup()` do `node:sqlite` — só existe em versões mais novas que o mínimo suportado.

## Consequências
Hospedar com disco persistente costuma ser pago. Backups no mesmo disco precisam ser copiados para fora periodicamente (fora do escopo do app).
