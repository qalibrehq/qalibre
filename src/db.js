// Storage: SQLite via libsql. A plain local file in development; with TURSO_DATABASE_URL set it is an
// embedded replica of a Turso database, so reads stay local and nothing is lost when the host restarts.
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const Database = createRequire(import.meta.url)('libsql')

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tokens (
  address     TEXT PRIMARY KEY,
  first_block INTEGER NOT NULL,
  symbol      TEXT,
  name        TEXT,
  creator     TEXT,
  creator_src TEXT
);
CREATE INDEX IF NOT EXISTS tokens_symbol ON tokens (symbol COLLATE NOCASE, first_block);
CREATE TABLE IF NOT EXISTS pools (
  id      TEXT PRIMARY KEY,
  c0      TEXT NOT NULL,
  c1      TEXT NOT NULL,
  fee     INTEGER NOT NULL,
  spacing INTEGER NOT NULL,
  hooks   TEXT NOT NULL,
  block   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pools_c0 ON pools (c0);
CREATE INDEX IF NOT EXISTS pools_c1 ON pools (c1);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS watches (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id     TEXT NOT NULL,
  claim_msg   INTEGER,
  caller      TEXT,
  claim       TEXT NOT NULL,
  kind        TEXT NOT NULL,
  target      REAL,
  token       TEXT NOT NULL,
  symbol      TEXT,
  creator     TEXT,
  pool        TEXT,
  token_is0   INTEGER,
  quote       TEXT,
  copy_of     TEXT,
  copy_block  INTEGER,
  lock_block  INTEGER NOT NULL,
  lock_time   INTEGER NOT NULL,
  due         INTEGER NOT NULL,
  supply      TEXT,
  dev0        TEXT,
  dead0       TEXT,
  sqrt0       TEXT,
  liq0        TEXT,
  alarms      TEXT NOT NULL DEFAULT '{}',
  status      TEXT NOT NULL DEFAULT 'watching',
  verdict     TEXT,
  check_block INTEGER,
  check_time  INTEGER,
  dev1        TEXT,
  dead1       TEXT,
  sqrt1       TEXT
);
CREATE INDEX IF NOT EXISTS watches_status ON watches (status, due);
-- Browser notifications: push addresses, and what each one follows.
CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS follows (endpoint TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, PRIMARY KEY (endpoint, kind, ref));
CREATE INDEX IF NOT EXISTS follows_target ON follows (kind, ref);
-- What happened while a call was watched: alarms and the check, shown on the receipt as a timeline.
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, watch_id INTEGER NOT NULL, block INTEGER NOT NULL, time INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS events_watch ON events (watch_id, id);
`

export function open(path = process.env.DB_PATH || './data/qalibre.sqlite') {
  mkdirSync(dirname(path), { recursive: true })
  // Turso needs both its address and a token; with either missing, run on the local file and say so.
  const url = process.env.TURSO_AUTH_TOKEN ? process.env.TURSO_DATABASE_URL : null
  if (process.env.TURSO_DATABASE_URL && !url) console.log('TURSO_AUTH_TOKEN not set: using a local database that a restart will wipe')
  const db = url ? new Database(path, { syncUrl: url, authToken: process.env.TURSO_AUTH_TOKEN, syncPeriod: 60, readYourWrites: true }) : new Database(path)
  if (url) db.sync()
  db.exec(SCHEMA)
  // Additive migrations for databases created by earlier versions.
  for (const sql of [
    'ALTER TABLE watches ADD COLUMN caller_id TEXT',
    // Calls read from X: the post, its author's display name and when it went out. src is 'x' or 'tg'.
    "ALTER TABLE watches ADD COLUMN src TEXT NOT NULL DEFAULT 'tg'",
    'ALTER TABLE watches ADD COLUMN x_id TEXT',
    'ALTER TABLE watches ADD COLUMN x_name TEXT',
  ]) {
    try { db.exec(sql) } catch {}
  }
  db.exec('CREATE INDEX IF NOT EXISTS watches_caller ON watches (caller COLLATE NOCASE)')
  db.exec('CREATE INDEX IF NOT EXISTS watches_token ON watches (token)')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS watches_x ON watches (x_id) WHERE x_id IS NOT NULL')
  db.exec('CREATE INDEX IF NOT EXISTS tokens_creator ON tokens (creator)')
  const clean = (row) => {
    if (row && '_metadata' in row) delete row._metadata
    return row
  }
  return {
    run: (sql, ...a) => db.prepare(sql).run(...a),
    get: (sql, ...a) => clean(db.prepare(sql).get(...a)),
    all: (sql, ...a) => db.prepare(sql).all(...a).map(clean),
    tx: (fn) => {
      db.exec('BEGIN')
      try { fn(); db.exec('COMMIT') } catch (e) { db.exec('ROLLBACK'); throw e }
    },
    meta: (k, v) => (v === undefined ? db.prepare('SELECT v FROM meta WHERE k = ?').get(k)?.v : db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, String(v))),
  }
}
