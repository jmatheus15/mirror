import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import { MIGRATIONS, databaseConfig, migrate, openDatabase, schemaVersion, wrapClient } from '../../src/db/database.js';
import { backupDatabase } from '../../src/db/backup.js';

const tempFile = (name) => pathToFileURL(path.join(mkdtempSync(path.join(tmpdir(), 'mirror-')), name)).href;
const tables = async (db) => (await db.all("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")).map((r) => r.name);
const USER = "INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES ('Ana', 'a@a.com', 'x', 'UTC', 1)";

// Todo banco aberto aqui é fechado no fim: conexão nativa aberta na saída pode derrubar o processo.
const opened = [];
after(() => { for (const db of opened) { try { db.close(); } catch { /* já fechado */ } } });
const open = async (...args) => { const db = await openDatabase(...args); opened.push(db); return db; };

describe('configuração do banco', () => {
  it('Turso quando há TURSO_DATABASE_URL; senão arquivo local; ":memory:" nos testes', () => {
    assert.deepEqual(databaseConfig({ TURSO_DATABASE_URL: 'libsql://x.turso.io', TURSO_AUTH_TOKEN: 't' }), { url: 'libsql://x.turso.io', authToken: 't' });
    assert.deepEqual(databaseConfig({ DB_FILE: ':memory:' }), { url: ':memory:' });
    assert.match(databaseConfig({ DB_FILE: 'data/x.db' }).url, /^file:\/\/.+\/data\/x\.db$/);
  });
});

describe('migrações', () => {
  it('banco novo fica na última versão com todas as tabelas', async () => {
    const db = await open();
    assert.equal(await schemaVersion(db), MIGRATIONS.length);
    assert.deepEqual(await tables(db), ['_schema_version', 'habits', 'rate_limits', 'sessions', 'tasks', 'users']);
  });

  it('reabrir não reaplica migrações; migração nova é aplicada uma vez', async () => {
    const url = tempFile('m.db');
    (await open({ url })).close();
    const db = await open({ url }, [...MIGRATIONS, ['CREATE TABLE extra (x)']]);
    assert.equal(await schemaVersion(db), MIGRATIONS.length + 1);
    db.close();
    (await open({ url }, [...MIGRATIONS, ['CREATE TABLE extra (x)']])).close();
  });

  it('regressão: banco anterior ao ADR 0026 (versão em PRAGMA user_version) sobe sem perder dados', async () => {
    const url = tempFile('legado.db');
    const legacy = wrapClient(createClient({ url }));
    for (const migration of MIGRATIONS.slice(0, 3)) for (const sql of migration) await legacy.run(sql);
    await legacy.run(USER);
    await legacy.run('PRAGMA user_version = 3');
    legacy.close();

    const db = await open({ url });
    assert.equal(await schemaVersion(db), MIGRATIONS.length);
    assert.equal((await db.get('SELECT name FROM users')).name, 'Ana');
    assert.ok((await tables(db)).includes('rate_limits'), 'só a migração 4 foi aplicada');
    db.close();
  });

  it('migrações antigas (1 → 3) sobem sem perder tarefas e com o índice único de hábito', async () => {
    const url = tempFile('v2.db');
    const old = await open({ url }, MIGRATIONS.slice(0, 2));
    await old.run(USER);
    await old.run("INSERT INTO tasks (id, user_id, title, effort, date, created_at) VALUES ('t1', 1, 'antiga', 'light', '2026-11-01', 1)");
    old.close();

    const db = await open({ url });
    assert.equal((await db.get('SELECT habit_id FROM tasks WHERE id = ?', ['t1'])).habit_id, null);
    await db.run("INSERT INTO habits (id, user_id, title, effort, weekdays, created_at) VALUES ('h1', 1, 'Ler', 'light', '0123456', 1)");
    await db.run("INSERT INTO tasks (id, user_id, title, effort, date, created_at, habit_id) VALUES ('t2', 1, 'Ler', 'light', '2026-11-02', 1, 'h1')");
    await assert.rejects(
      db.run("INSERT INTO tasks (id, user_id, title, effort, date, created_at, habit_id) VALUES ('t3', 1, 'Ler', 'light', '2026-11-02', 1, 'h1')"),
      /UNIQUE/,
      'um hábito gera no máximo uma tarefa por dia',
    );
    db.close();
  });

  it('migração com erro é desfeita inteira e a versão não muda', async () => {
    const db = await open();
    const broken = [...MIGRATIONS, ['CREATE TABLE parcial (x)', 'INSERT INTO tabela_que_nao_existe VALUES (1)']];
    await assert.rejects(migrate(db, broken), new RegExp(`Migração ${MIGRATIONS.length + 1} falhou`));
    assert.equal(await schemaVersion(db), MIGRATIONS.length);
    assert.ok(!(await tables(db)).includes('parcial'));
  });

  it('batch é tudo ou nada', async () => {
    const db = await open();
    await assert.rejects(db.batch([[USER], [USER]]), /UNIQUE/); // e-mail repetido no segundo
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM users')).n, 0);
    await db.batch([[USER]]);
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM users')).n, 1);
  });

  it('recusa banco mais novo que o código', async () => {
    const db = await open();
    await db.run('UPDATE _schema_version SET version = ?', [MIGRATIONS.length + 5]);
    await assert.rejects(migrate(db), /Atualize o código/);
  });
});

describe('backup', () => {
  it('cria uma cópia legível com os mesmos dados', async () => {
    const db = await open();
    await db.run(USER);
    const file = await backupDatabase(db, mkdtempSync(path.join(tmpdir(), 'mirror-')));
    const copy = wrapClient(createClient({ url: pathToFileURL(file).href }));
    assert.equal((await copy.get('SELECT name FROM users')).name, 'Ana');
    assert.equal(await schemaVersion(copy), MIGRATIONS.length);
    copy.close();
  });

  it('mantém só as N cópias mais recentes', async () => {
    const db = await open();
    const dir = mkdtempSync(path.join(tmpdir(), 'mirror-'));
    for (let day = 1; day <= 5; day += 1) {
      await backupDatabase(db, dir, { keep: 3, now: new Date(`2026-12-0${day}T10:00:00Z`) });
    }
    assert.deepEqual(readdirSync(dir).sort(), [
      'mirror-2026-12-03T10-00-00-000Z.db',
      'mirror-2026-12-04T10-00-00-000Z.db',
      'mirror-2026-12-05T10-00-00-000Z.db',
    ]);
  });
});
