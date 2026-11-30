import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDatabase } from './db/database.js';

const root = fileURLToPath(new URL('../..', import.meta.url));

const port = Number(process.env.PORT ?? 3000);
// Por padrão só aceita conexões da própria máquina; use HOST=0.0.0.0 para expor na rede.
const host = process.env.HOST ?? '127.0.0.1';

const db = openDatabase(process.env.DB_FILE ?? path.join(root, 'data', 'mirror.db'));
const app = createApp({
  db,
  staticDir: path.join(root, 'frontend'),
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT ?? 10),
});

createServer(app).listen(port, host, () => {
  console.log(`MIRROR rodando em http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});
