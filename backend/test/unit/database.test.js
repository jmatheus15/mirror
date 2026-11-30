import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS, migrate, openDatabase, schemaVersion, transaction } from '../../src/db/database.js';
import { backupDatabase } from '../../src/db/backup.js';

const tempDir = () => mkdtempSync(path.join(tmpdir(), 'mirror-'));
const tables = (db) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((r) => r.name);

describe('migrações', () => {
  it('banco novo fica na última versão com todas as tabelas', () => {
    const db = openDatabase();
    assert.equal(schemaVersion(db), MIGRATIONS.length);
    assert.deepEqual(tables(db), ['habits', 'sessions', 'tasks', 'users']);
  });

  it('migração 3 cria hábitos e liga tarefas a eles sem perder tarefas antigas', () => {
    const file = path.join(tempDir(), 'v2.db');
    const old = openDatabase(file, MIGRATIONS.slice(0, 2));
    old.exec("INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES ('D', 'd@d.com', 'x', 'UTC', 1)");
    old.exec("INSERT INTO tasks (id, user_id, title, effort, date, created_at) VALUES ('t1', 1, 'antiga', 'light', '2026-11-01', 1)");
    old.close();

    const db = openDatabase(file);
    assert.equal(db.prepare('SELECT habit_id FROM tasks WHERE id = ?').get('t1').habit_id, null);
    db.exec("INSERT INTO habits (id, user_id, title, effort, weekdays, created_at) VALUES ('h1', 1, 'Ler', 'light', '0123456', 1)");
    db.exec("INSERT INTO tasks (id, user_id, title, effort, date, created_at, habit_id) VALUES ('t2', 1, 'Ler', 'light', '2026-11-02', 1, 'h1')");
    assert.throws(
      () => db.exec("INSERT INTO tasks (id, user_id, title, effort, date, created_at, habit_id) VALUES ('t3', 1, 'Ler', 'light', '2026-11-02', 1, 'h1')"),
      /UNIQUE/,
      'um hábito gera no máximo uma tarefa por dia',
    );
    db.close();
  });

  it('reabrir não reaplica migrações', () => {
    const file = path.join(tempDir(), 'm.db');
    openDatabase(file).close();
    const db = openDatabase(file, [...MIGRATIONS, 'CREATE TABLE extra (x)']);
    assert.equal(schemaVersion(db), MIGRATIONS.length + 1);
    db.close();
    assert.doesNotThrow(() => openDatabase(file, [...MIGRATIONS, 'CREATE TABLE extra (x)']).close());
  });

  it('regressão: banco criado antes das migrações (versão 0 com tabelas) sobe sem perder dados', () => {
    const file = path.join(tempDir(), 'legado.db');
    const legacy = new DatabaseSync(file);
    legacy.exec(MIGRATIONS[0]);
    legacy.exec("INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES ('Ana', 'a@a.com', 'x', 'UTC', 1)");
    legacy.close();

    const db = openDatabase(file);
    assert.equal(schemaVersion(db), MIGRATIONS.length);
    assert.equal(db.prepare('SELECT name FROM users').get().name, 'Ana');
    db.close();
  });

  it('migração 2 adiciona timezone_changed_at sem apagar dados', () => {
    const file = path.join(tempDir(), 'v1.db');
    openDatabase(file, MIGRATIONS.slice(0, 1)).exec(
      "INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES ('Caio', 'c@c.com', 'x', 'UTC', 1)",
    );
    const db = openDatabase(file);
    const row = db.prepare('SELECT name, timezone_changed_at FROM users').get();
    assert.equal(row.name, 'Caio');
    assert.equal(row.timezone_changed_at, null);
    db.close();
  });

  it('migração com erro é desfeita inteira e a versão não muda', () => {
    const db = openDatabase();
    const broken = [...MIGRATIONS, 'CREATE TABLE parcial (x); INSERT INTO tabela_que_nao_existe VALUES (1);'];
    assert.throws(() => migrate(db, broken), new RegExp(`Migração ${MIGRATIONS.length + 1} falhou`));
    assert.equal(schemaVersion(db), MIGRATIONS.length);
    assert.ok(!tables(db).includes('parcial'));
  });

  it('transaction desfaz tudo se algo falhar no meio', () => {
    const db = openDatabase();
    const insert = () => db.exec("INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES ('T', 't@t.com', 'x', 'UTC', 1)");
    assert.throws(() => transaction(db, () => {
      insert();
      insert(); // e-mail repetido: UNIQUE falha
    }), /UNIQUE/);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
    assert.equal(transaction(db, () => { insert(); return 'ok'; }), 'ok');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
  });

  it('recusa banco mais novo que o código', () => {
    const db = openDatabase();
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length + 5}`);
    assert.throws(() => migrate(db), /Atualize o código/);
  });
});

describe('backup', () => {
  it('cria uma cópia legível com os mesmos dados', () => {
    const db = openDatabase();
    db.exec("INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES ('Bia', 'b@b.com', 'x', 'UTC', 1)");
    const file = backupDatabase(db, tempDir());
    const copy = new DatabaseSync(file);
    assert.equal(copy.prepare('SELECT name FROM users').get().name, 'Bia');
    assert.equal(schemaVersion(copy), MIGRATIONS.length);
    copy.close();
  });

  it('mantém só as N cópias mais recentes', () => {
    const db = openDatabase();
    const dir = tempDir();
    for (let day = 1; day <= 5; day += 1) {
      backupDatabase(db, dir, { keep: 3, now: new Date(`2026-12-0${day}T10:00:00Z`) });
    }
    assert.deepEqual(readdirSync(dir).sort(), [
      'mirror-2026-12-03T10-00-00-000Z.db',
      'mirror-2026-12-04T10-00-00-000Z.db',
      'mirror-2026-12-05T10-00-00-000Z.db',
    ]);
  });
});
