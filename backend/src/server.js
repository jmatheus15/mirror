import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { DEFAULT_DB_FILE, openDatabase } from './db/database.js';

const port = Number(process.env.PORT ?? 3000);
// Por padrão só aceita conexões da própria máquina; em produção use HOST=0.0.0.0 (docs/DEPLOY.md).
const host = process.env.HOST ?? '127.0.0.1';

const db = openDatabase(DEFAULT_DB_FILE);
const app = createApp({
  db,
  staticDir: fileURLToPath(new URL('../../frontend', import.meta.url)),
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT ?? 10),
  trustProxy: process.env.TRUST_PROXY === 'true',
});

const server = createServer(app).listen(port, host, () => {
  console.log(`MIRROR rodando em http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});

// Plataformas de deploy mandam SIGTERM antes de parar: termina as requisições e fecha o banco.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
