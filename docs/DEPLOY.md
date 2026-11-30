# Deploy do MIRROR

O MIRROR é um único processo Node.js que serve a API e o front. Qualquer serviço que rode Node ≥ 22.13 e ofereça **disco persistente** funciona. Decisões em [ADR 0017](adr/0017-deploy-atras-de-proxy.md).

## O que o serviço precisa

| Item | Valor |
|---|---|
| Comando de build | nenhum (sem dependências) |
| Comando de start | `npm start` |
| Versão do Node | 22 ou 24 (lida de `engines` no `package.json`) |
| Disco persistente | montado, por exemplo, em `/var/data` |
| Health check | `GET /api/health` → `200` |

## Variáveis de ambiente

| Variável | Produção | Por quê |
|---|---|---|
| `HOST` | `0.0.0.0` | O padrão `127.0.0.1` não aceita conexões de fora |
| `PORT` | definida pela plataforma | O servidor já lê `PORT` |
| `DB_FILE` | `/var/data/mirror.db` | O banco precisa ficar no disco persistente; fora dele, é apagado a cada deploy |
| `TRUST_PROXY` | `true` | A plataforma fica na frente do app (proxy). Sem isso, todos os usuários parecem ter o mesmo IP e o rate limit de login bloqueia todo mundo junto |
| `AUTH_RATE_LIMIT` | `10` (padrão) | Tentativas de login/cadastro por IP a cada 15 min |

> ⚠️ Só use `TRUST_PROXY=true` atrás de um proxy que **acrescenta** o IP real ao `X-Forwarded-For` (Render, Railway, Fly.io, Heroku fazem isso). Rodando exposto direto na internet, deixe desligado: o cliente poderia forjar o header.

## Exemplo: Render

1. **New → Web Service** e escolha o repositório `mirror`, branch `main`.
2. Runtime **Node**. Build command: deixe vazio ou `true`. Start command: `npm start`.
3. Em **Disks**, adicione um disco montado em `/var/data` (exige plano pago; o plano grátis não tem disco persistente e perde os dados a cada deploy).
4. Em **Environment**, crie as variáveis da tabela acima.
5. Health check path: `/api/health`.

Railway (volume) e Fly.io (volume) seguem o mesmo padrão: start `npm start`, volume para `DB_FILE` e as mesmas variáveis.

## HTTPS

As plataformas acima entregam HTTPS automático. O app já envia `Strict-Transport-Security` (HSTS), que o navegador só respeita em HTTPS.

## Backup

```powershell
npm run backup
```

Cria `mirror-<data>.db` em `data/backups/` (ou em `BACKUP_DIR`) e mantém as 7 cópias mais recentes (`BACKUP_KEEP`). Pode rodar com o servidor ligado.

Em produção:

- Agende o comando (cron job da plataforma) uma vez por dia, com `DB_FILE` e `BACKUP_DIR=/var/data/backups`.
- **Copie os backups para fora do servidor** de tempos em tempos: backup no mesmo disco não protege contra perda do disco.
- Para restaurar: pare o serviço, substitua o arquivo de `DB_FILE` por um backup e suba de novo. As migrações atualizam o banco se o backup for de uma versão anterior.

## Atualizações de banco

O banco é migrado automaticamente ao subir o servidor ([ADR 0015](adr/0015-migracoes-versionadas.md)). Se o código for mais antigo que o banco (rollback de deploy), o servidor se recusa a subir em vez de corromper dados: volte para a versão nova do código.
