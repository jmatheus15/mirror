# Deploy do MIRROR (Vercel + Turso)

O MIRROR roda na **Vercel**: o front é servido como arquivos estáticos (`frontend/`) e a API é uma função serverless (`api/index.js`). O banco é o **Turso** (SQLite na nuvem), criado pela integração da Vercel. Decisões em [ADR 0026](adr/0026-vercel-e-turso.md).

**No ar:** https://mirror-lovat-psi.vercel.app (produção, publicada a cada merge na `main`).

## Primeira vez

1. **Importar o projeto:** em vercel.com, **Add New… → Project**, escolha o repositório `mirror` do GitHub.
   - Framework Preset: **Other**.
   - Não precisa mudar nada: o `vercel.json` já define o diretório (`frontend`), a instalação e as rotas.
2. **Criar o banco:** no projeto, **Storage → Create Database → Turso**, aceite os termos e conecte o banco ao projeto (Production e Preview). Em **Custom Environment Variable Prefix** troque o padrão `STORAGE` por **`TURSO`**: a integração cria as variáveis `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN`.
3. **Publicar de novo** (Deployments → Redeploy), para a função enxergar as variáveis.
4. Confira `https://<seu-projeto>.vercel.app/api/health` → `{"status":"ok"}`.

As tabelas são criadas sozinhas na primeira requisição (migrações; ADR 0015/0026).

## Variáveis de ambiente

| Variável | Quem define | Para que serve |
|---|---|---|
| `TURSO_DATABASE_URL` | Integração Turso | Endereço do banco |
| `TURSO_AUTH_TOKEN` | Integração Turso | Token de acesso ao banco |
| `AUTH_RATE_LIMIT` | Opcional (padrão 10) | Tentativas de login/senha/importação por IP a cada 15 min |
| `API_RATE_LIMIT` | Opcional (padrão 300) | Requisições à API por IP por minuto |

**Teste em sala (todos no mesmo Wi-Fi = mesmo IP):** antes da sessão, crie `AUTH_RATE_LIMIT=300` e `API_RATE_LIMIT=5000` em Settings → Environment Variables (Production) e faça Redeploy. Depois do teste, apague as duas e faça Redeploy para voltar aos limites de proteção.

`TRUST_PROXY` não é necessária: na Vercel a função sempre confia no `X-Forwarded-For` da própria Vercel.

## Dia a dia

- **Merge na `main`** publica em produção automaticamente.
- **Cada PR** ganha uma URL de preview (usa o mesmo banco, se a integração estiver ligada também para Preview).
- O CI (testes + E2E) precisa passar antes do merge (proteção da `main`).

## Backup e restauração

- **Turso:** o painel do Turso tem restauração para um ponto no tempo (Point-in-Time Restore). Para uma cópia manual: `turso db shell <banco> .dump > backup.sql` (CLI do Turso).
- **Seus dados como usuário:** Perfil → **Baixar meus dados (JSON)** (ADR 0021).
- `npm run backup` vale só para o banco local (`data/mirror.db`).

## Rodar localmente

```powershell
npm install
npm start
```

Sem `TURSO_DATABASE_URL`, o app usa o SQLite local em `data/mirror.db`. Com ela (ex.: `vercel env pull .env.local` e carregando o arquivo), usa o Turso.
