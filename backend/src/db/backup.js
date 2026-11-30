import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_DB_FILE, openDatabase } from './database.js';

const BACKUP_NAME = /^mirror-[\dT-]+Z\.db$/;

/**
 * Copia consistente do banco (VACUUM INTO funciona com o servidor rodando)
 * e mantém só as `keep` cópias mais recentes. Devolve o caminho criado.
 */
export function backupDatabase(db, dir, { keep = 7, now = new Date() } = {}) {
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `mirror-${now.toISOString().replace(/[:.]/g, '-')}.db`);
  db.prepare('VACUUM INTO ?').run(file);

  const backups = readdirSync(dir).filter((name) => BACKUP_NAME.test(name)).sort();
  for (const old of backups.slice(0, -keep)) rmSync(path.join(dir, old));
  return file;
}

// Uso: npm run backup  (BACKUP_DIR e BACKUP_KEEP opcionais)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.env.BACKUP_DIR ?? path.join(path.dirname(DEFAULT_DB_FILE), 'backups');
  const db = openDatabase(DEFAULT_DB_FILE);
  try {
    console.log(`Backup criado: ${backupDatabase(db, dir, { keep: Number(process.env.BACKUP_KEEP ?? 7) })}`);
  } finally {
    db.close();
  }
}
