// Função serverless da Vercel: atende todo /api/* (ADR 0026).
// Os arquivos do front são servidos pela própria Vercel a partir de frontend/ (vercel.json).
import { createApp } from '../backend/src/app.js';
import { databaseConfig, openDatabase } from '../backend/src/db/database.js';
import { sendJson } from '../backend/src/http/respond.js';

// Uma conexão e uma rodada de migrações por instância (a Vercel reaproveita a instância entre requisições).
const startApp = async () => createApp({
  db: await openDatabase(databaseConfig()),
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT ?? 10),
  apiRateLimit: Number(process.env.API_RATE_LIMIT ?? 300),
  trustProxy: true, // a Vercel sempre fica na frente e escreve X-Forwarded-For / X-Forwarded-Proto
});

/** O vercel.json reescreve /api/<rota> para /api?__route=<rota>; aqui o caminho original volta. */
export function originalUrl(rawUrl) {
  const url = new URL(rawUrl, 'http://localhost');
  const route = url.searchParams.get('__route');
  if (route === null) return rawUrl;
  url.searchParams.delete('__route');
  return `/api/${route}${url.search}`;
}

export default async function handler(req, res) {
  req.url = originalUrl(req.url);
  let app;
  try {
    app = await (globalThis.mirrorApp ??= startApp());
  } catch (error) {
    // Falha ao abrir o banco: descarta a promessa quebrada para a próxima requisição tentar de novo.
    globalThis.mirrorApp = undefined;
    console.error(error);
    return sendJson(res, 503, { error: 'Serviço indisponível. Tente de novo em instantes.' });
  }
  await app(req, res);
}
