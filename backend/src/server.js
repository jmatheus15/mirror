// Servidor local (npm start). Na Vercel quem atende é api/index.js (ADR 0026).
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { databaseConfig, openDatabase } from './db/database.js';

const port = Number(process.env.PORT ?? 3000);
// Por padrão só aceita conexões da própria máquina; use HOST=0.0.0.0 para expor na rede.
const host = process.env.HOST ?? '127.0.0.1';

const db = await openDatabase(databaseConfig());
const app = createApp({
  db,
  staticDir: fileURLToPath(new URL('../../frontend', import.meta.url)),
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT ?? 10),
  apiRateLimit: Number(process.env.API_RATE_LIMIT ?? 300),
  trustProxy: process.env.TRUST_PROXY === 'true',
});

const server = createServer(app).listen(port, host, () => {
  console.log(`MIRROR rodando em http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});

// SIGTERM/SIGINT: termina as requisições em andamento e fecha o banco.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
