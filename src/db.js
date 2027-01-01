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

// Two stores. The chain index (every token and pool, thousands of rows a minute) is a cache that can always
// be rebuilt from the chain, so it lives in a plain local file. Everything people make (receipts, accounts,
// follows, the bot's threads) is kept for good: with Turso set, that store is an embedded replica, so reads
// stay local and each write goes to Turso. Writes to a replica wait on the network, which is why the index
// never goes there: thousands of waiting writes froze the server long enough for the host to restart it.
//
// Discovery follows the same rule. Robinhood Chain deploys dozens of contracts an hour and nearly all are tokens or
// copies of code Qali already knows, so those rows, the code fingerprints and the read position stay in the cache too.
// Only real places (new code) are kept on Turso. Sending every copy there used up the free monthly reads in December.
const CACHE = /\b(?:FROM|INTO|UPDATE|JOIN|EXISTS|ON)\s+(?:tokens|pools|codes|quiet|seen_contracts)\b/i
const CACHE_META = /^(pools_idx|pons_idx|moona_idx|disc_idx)$/

function prepare(db) {
  db.exec(SCHEMA)
  // Additive migrations for databases created by earlier versions.
  for (const sql of [
    'ALTER TABLE watches ADD COLUMN caller_id TEXT',
    // Calls read from X: the post, its author's display name and when it went out. src is 'x' or 'tg'.
    "ALTER TABLE watches ADD COLUMN src TEXT NOT NULL DEFAULT 'tg'",
    'ALTER TABLE watches ADD COLUMN x_id TEXT',
    'ALTER TABLE watches ADD COLUMN x_name TEXT',
    // How the promise was read: 'ai' (checked by the rules) or 'rules', and the exact words it rests on.
    'ALTER TABLE watches ADD COLUMN read_by TEXT',
    'ALTER TABLE watches ADD COLUMN promise TEXT',
    // A launchpad's own market for the token (the Moona curve), which holds the unsold supply.
    'ALTER TABLE tokens ADD COLUMN curve TEXT',
  ]) {
    try { db.exec(sql) } catch {}
  }
  db.exec('CREATE INDEX IF NOT EXISTS watches_caller ON watches (caller COLLATE NOCASE)')
  db.exec('CREATE INDEX IF NOT EXISTS watches_token ON watches (token)')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS watches_x ON watches (x_id) WHERE x_id IS NOT NULL')
  db.exec('CREATE INDEX IF NOT EXISTS tokens_creator ON tokens (creator)')
}

export function open(path = process.env.DB_PATH || './data/qalibre.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  // Turso needs both its address and a token; with either missing, run on the local file and say so.
  const url = process.env.TURSO_AUTH_TOKEN ? process.env.TURSO_DATABASE_URL : null
  if (process.env.TURSO_DATABASE_URL && !url) console.log('TURSO_AUTH_TOKEN not set: using a local database that a restart will wipe')
  let store, cache
  if (url) {
    // The replica gets its own file name, so it never collides with a plain file left by an earlier run.
    // Only this server writes, and readYourWrites already brings each of its writes back, so the timed pull is a slow
    // safety net (every 15 minutes) rather than a pull every minute.
    store = new Database(path.replace(/(\.sqlite)?$/, '.replica.sqlite'), { syncUrl: url, authToken: process.env.TURSO_AUTH_TOKEN, syncPeriod: 900, readYourWrites: true })
    try { store.sync() } catch (e) { console.log('TURSO SYNC FAILED at start, serving the last local copy:', e.message) }
    cache = new Database(path.replace(/(\.sqlite)?$/, '.cache.sqlite'))
    prepare(cache)
    console.log('storage: receipts and accounts on Turso, chain index in a local cache')
  } else {
    store = cache = new Database(path)
  }
  prepare(store)
  const pick = (sql) => (CACHE.test(sql) ? cache : store)
  const clean = (row) => {
    if (row && '_metadata' in row) delete row._metadata
    return row
  }
  return {
    run: (sql, ...a) => pick(sql).prepare(sql).run(...a),
    get: (sql, ...a) => clean(pick(sql).prepare(sql).get(...a)),
    all: (sql, ...a) => pick(sql).prepare(sql).all(...a).map(clean),
    // Transactions are only used by the chain index, so they run on the cache.
    tx: (fn) => {
      cache.exec('BEGIN')
      try { fn(); cache.exec('COMMIT') } catch (e) { cache.exec('ROLLBACK'); throw e }
    },
    meta: (k, v) => {
      const db = CACHE_META.test(k) ? cache : store
      return v === undefined ? db.prepare('SELECT v FROM meta WHERE k = ?').get(k)?.v : db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, String(v))
    },
  }
}
