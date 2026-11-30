import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
  PRAGMA foreign_keys = ON;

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
`;

/** Abre (e cria, se preciso) o banco. Sem argumento, usa um banco em memória (testes). */
export function openDatabase(file = ':memory:') {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  return db;
}
