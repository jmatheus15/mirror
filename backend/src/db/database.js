import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

export const DEFAULT_DB_FILE = process.env.DB_FILE
  ?? fileURLToPath(new URL('../../../data/mirror.db', import.meta.url));

/**
 * Migrações em ordem: a posição + 1 é a versão (guardada em PRAGMA user_version).
 * Nunca edite uma migração já publicada: adicione uma nova no fim (ADR 0015).
 */
export const MIGRATIONS = Object.freeze([
  // 1 — schema inicial da v2. IF NOT EXISTS deixa bancos criados antes das migrações subirem sem erro.
  `
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT    NOT NULL,
    timezone      TEXT    NOT NULL,
    created_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id           TEXT    PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title        TEXT    NOT NULL,
    effort       TEXT    NOT NULL CHECK (effort IN ('light', 'medium', 'heavy')),
    date         TEXT    NOT NULL,
    created_at   INTEGER NOT NULL,
    completed_at INTEGER,
    quick        INTEGER NOT NULL DEFAULT 0,
    deleted_at   INTEGER
  );

  CREATE INDEX IF NOT EXISTS tasks_user_date ON tasks (user_id, date);
  `,

  // 2 — quando o fuso foi trocado pela última vez; limita a uma troca por 24 h (ADR 0018).
  'ALTER TABLE users ADD COLUMN timezone_changed_at INTEGER;',

  // 3 — hábitos: modelos que geram a tarefa do dia (ADR 0020).
  `
  CREATE TABLE habits (
    id         TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT    NOT NULL,
    effort     TEXT    NOT NULL CHECK (effort IN ('light', 'medium', 'heavy')),
    weekdays   TEXT    NOT NULL, -- dígitos 0-6 (0 = domingo), ex.: "12345"
    created_at INTEGER NOT NULL
  );
  CREATE INDEX habits_user ON habits (user_id);

  ALTER TABLE tasks ADD COLUMN habit_id TEXT REFERENCES habits(id) ON DELETE SET NULL;
  -- No máximo uma tarefa por hábito por dia, mesmo com requisições simultâneas.
  CREATE UNIQUE INDEX tasks_habit_date ON tasks (habit_id, date) WHERE habit_id IS NOT NULL;
  `,
]);

export const schemaVersion = (db) => db.prepare('PRAGMA user_version').get().user_version;

/** Tudo ou nada: se `work` lançar erro, nada do que ele escreveu fica no banco. */
export function transaction(db, work) {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Aplica as migrações pendentes, cada uma numa transação. Devolve a versão final. */
export function migrate(db, migrations = MIGRATIONS) {
  const current = schemaVersion(db);
  if (current > migrations.length) {
    throw new Error(`Banco na versão ${current}, mas o código só conhece até a ${migrations.length}. Atualize o código.`);
  }
  for (let version = current + 1; version <= migrations.length; version += 1) {
    try {
      transaction(db, () => {
        db.exec(migrations[version - 1]);
        db.exec(`PRAGMA user_version = ${version}`);
      });
    } catch (error) {
      throw new Error(`Migração ${version} falhou: ${error.message}`, { cause: error });
    }
  }
  return migrations.length;
}

/** Abre (e cria, se preciso) o banco e aplica as migrações. Sem argumento, usa memória (testes). */
export function openDatabase(file = ':memory:', migrations = MIGRATIONS) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db, migrations);
  return db;
}
