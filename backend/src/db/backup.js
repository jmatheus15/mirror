import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_DB_FILE, databaseConfig, openDatabase } from './database.js';

const BACKUP_NAME = /^mirror-[\dT-]+Z\.db$/;

/**
 * Cópia consistente de um banco LOCAL (VACUUM INTO funciona com o servidor rodando)
 * e mantém só as `keep` cópias mais recentes. Devolve o caminho criado.
 * No Turso, o backup é do próprio Turso (restauração para um ponto no tempo; ADR 0026).
 */
export async function backupDatabase(db, dir, { keep = 7, now = new Date() } = {}) {
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `mirror-${now.toISOString().replace(/[:.]/g, '-')}.db`);
  await db.run('VACUUM INTO ?', [file]);

  const backups = readdirSync(dir).filter((name) => BACKUP_NAME.test(name)).sort();
  for (const old of backups.slice(0, -keep)) rmSync(path.join(dir, old));
  return file;
}

// Uso: npm run backup  (BACKUP_DIR e BACKUP_KEEP opcionais)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = databaseConfig();
  if (!config.url.startsWith('file:')) {
    console.error('npm run backup é para o banco local. No Turso, use o painel (Point-in-Time Restore) ou "turso db shell <banco> .dump".');
    process.exit(1);
  }
  const dir = process.env.BACKUP_DIR ?? path.join(path.dirname(DEFAULT_DB_FILE), 'backups');
  const db = await openDatabase(config);
  try {
    console.log(`Backup criado: ${await backupDatabase(db, dir, { keep: Number(process.env.BACKUP_KEEP ?? 7) })}`);
  } finally {
    db.close();
  }
}
