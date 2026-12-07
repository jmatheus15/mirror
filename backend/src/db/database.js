import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const isRemote = (url) => /^(libsql|https?|wss?):/.test(url);

export const DEFAULT_DB_FILE = process.env.DB_FILE
  ?? fileURLToPath(new URL('../../../data/mirror.db', import.meta.url));

/**
 * Onde está o banco (ADR 0026): Turso na Vercel (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN,
 * injetadas pela integração) ou um arquivo SQLite local (DB_FILE; ":memory:" nos testes).
 */
export function databaseConfig(env = process.env) {
  if (env.TURSO_DATABASE_URL) return { url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN };
  const file = env.DB_FILE ?? DEFAULT_DB_FILE;
  return { url: file === ':memory:' ? ':memory:' : pathToFileURL(path.resolve(file)).href };
}

/**
 * Migrações em ordem: a posição + 1 é a versão (guardada na tabela _schema_version; ADR 0026).
 * Cada migração é uma lista de comandos aplicada num lote atômico.
 * Nunca edite uma migração já publicada: adicione uma nova no fim (ADR 0015).
 */
export const MIGRATIONS = Object.freeze([
  // 1 — schema inicial da v2. IF NOT EXISTS deixa bancos criados antes das migrações subirem sem erro.
  [
    `CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY,
      name          TEXT    NOT NULL,
      email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT    NOT NULL,
      timezone      TEXT    NOT NULL,
      created_at    INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT    PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS tasks (
      id           TEXT    PRIMARY KEY,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title        TEXT    NOT NULL,
      effort       TEXT    NOT NULL CHECK (effort IN ('light', 'medium', 'heavy')),
      date         TEXT    NOT NULL,
      created_at   INTEGER NOT NULL,
      completed_at INTEGER,
      quick        INTEGER NOT NULL DEFAULT 0,
      deleted_at   INTEGER
    )`,
    'CREATE INDEX IF NOT EXISTS tasks_user_date ON tasks (user_id, date)',
  ],

  // 2 — quando o fuso foi trocado pela última vez; limita a uma troca por 24 h (ADR 0018).
  ['ALTER TABLE users ADD COLUMN timezone_changed_at INTEGER'],

  // 3 — hábitos: modelos que geram a tarefa do dia (ADR 0020).
  [
    `CREATE TABLE habits (
      id         TEXT    PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title      TEXT    NOT NULL,
      effort     TEXT    NOT NULL CHECK (effort IN ('light', 'medium', 'heavy')),
      weekdays   TEXT    NOT NULL, -- dígitos 0-6 (0 = domingo), ex.: "12345"
      created_at INTEGER NOT NULL
    )`,
    'CREATE INDEX habits_user ON habits (user_id)',
    'ALTER TABLE tasks ADD COLUMN habit_id TEXT REFERENCES habits(id) ON DELETE SET NULL',
    // No máximo uma tarefa por hábito por dia, mesmo com requisições simultâneas.
    'CREATE UNIQUE INDEX tasks_habit_date ON tasks (habit_id, date) WHERE habit_id IS NOT NULL',
  ],

  // 4 — rate limit de login no banco: na Vercel cada função tem a própria memória (ADR 0026).
  [
    `CREATE TABLE rate_limits (
      key      TEXT    PRIMARY KEY,
      count    INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    )`,
    'CREATE INDEX rate_limits_reset ON rate_limits (reset_at)',
  ],
  // 5 — horário (HH:MM) e descrição opcionais em tarefas e hábitos, pedidos no teste de usabilidade.
  [
    'ALTER TABLE tasks ADD COLUMN time TEXT',
    'ALTER TABLE tasks ADD COLUMN description TEXT',
    'ALTER TABLE habits ADD COLUMN time TEXT',
    'ALTER TABLE habits ADD COLUMN description TEXT',
  ],
]);

/**
 * Acesso ao banco com quatro operações, todas assíncronas (o cliente do Turso fala pela rede).
 * Linhas voltam como objetos { coluna: valor }.
 */
export function wrapClient(client) {
  const execute = (sql, args = []) => client.execute({ sql, args });
  return {
    async get(sql, args) {
      return (await execute(sql, args)).rows[0];
    },
    async all(sql, args) {
      return (await execute(sql, args)).rows;
    },
    async run(sql, args) {
      const result = await execute(sql, args);
      return { changes: result.rowsAffected, lastInsertRowid: Number(result.lastInsertRowid) };
    },
    /** Tudo ou nada: [[sql, args], ...] num lote atômico. */
    async batch(statements) {
      return client.batch(statements.map(([sql, args = []]) => ({ sql, args })), 'write');
    },
    close() {
      client.close();
    },
  };
}

export async function schemaVersion(db) {
  return (await db.get('SELECT version FROM _schema_version')).version;
}

/** Aplica as migrações pendentes, cada uma num lote atômico. Devolve a versão final. */
export async function migrate(db, migrations = MIGRATIONS) {
  await db.run('CREATE TABLE IF NOT EXISTS _schema_version (version INTEGER NOT NULL)');
  if (!(await db.get('SELECT version FROM _schema_version'))) {
    // Bancos locais anteriores ao ADR 0026 guardavam a versão em PRAGMA user_version.
    const legacy = (await db.get('PRAGMA user_version'))?.user_version ?? 0;
    await db.run('INSERT INTO _schema_version (version) VALUES (?)', [legacy]);
  }

  const current = await schemaVersion(db);
  if (current > migrations.length) {
    throw new Error(`Banco na versão ${current}, mas o código só conhece até a ${migrations.length}. Atualize o código.`);
  }
  for (let version = current + 1; version <= migrations.length; version += 1) {
    try {
      await db.batch([
        ...migrations[version - 1].map((sql) => [sql]),
        ['UPDATE _schema_version SET version = ?', [version]],
      ]);
    } catch (error) {
      throw new Error(`Migração ${version} falhou: ${error.message}`, { cause: error });
    }
  }
  return migrations.length;
}

/** Abre o banco (Turso ou arquivo local) e aplica as migrações. Sem argumento, usa memória (testes). */
export async function openDatabase({ url = ':memory:', authToken } = {}, migrations = MIGRATIONS) {
  if (url.startsWith('file:')) mkdirSync(path.dirname(fileURLToPath(url)), { recursive: true });
  // Remoto (Turso/Vercel): cliente só HTTP, sem módulo nativo. Local: cliente com SQLite embutido.
  const { createClient } = isRemote(url) ? await import('@libsql/client/web') : await import('@libsql/client');
  const db = wrapClient(createClient({ url, authToken }));
  // Localmente liga as chaves estrangeiras; as exclusões do app não dependem disso (ADR 0026).
  if (!isRemote(url)) await db.run('PRAGMA foreign_keys = ON');
  await migrate(db, migrations);
  return db;
}
