// Founding Explorers: the first people whose Qali explores for a full week in the testnet practice round,
// with at least one stamp to show for it. Each gets a number in the order they finish, and on mainnet
// day one collects a numbered Founding Explorer stamp. The list and numbers are kept here until then.

export const FOUNDERS = 100
const DAY = 86400
const FULL = 7 * DAY - 2 * 3600 // a week of exploring, with a little room for when the approval was signed

export function founders(db, { practice = false, now = () => Math.floor(Date.now() / 1000) } = {}) {
  db.run('CREATE TABLE IF NOT EXISTS weeks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, start INTEGER NOT NULL, until INTEGER NOT NULL, ended INTEGER)')
  db.run('CREATE TABLE IF NOT EXISTS founders (user_id INTEGER PRIMARY KEY, n INTEGER NOT NULL UNIQUE, address TEXT NOT NULL, at INTEGER NOT NULL)')
  // Weeks that were already under way before this was added.
  if (!db.get('SELECT 1 AS x FROM weeks LIMIT 1')) for (const p of db.all('SELECT user_id, at, until FROM permits')) db.run('INSERT INTO weeks (user_id, start, until) VALUES (?,?,?)', p.user_id, p.at, p.until)

  /** A new week of exploring began. Any week still open for this person ends now. */
  function started(userId, start, until) {
    if (!practice) return
    db.run('UPDATE weeks SET ended = ? WHERE user_id = ? AND ended IS NULL AND until > ?', start, userId, start)
    db.run('INSERT INTO weeks (user_id, start, until) VALUES (?,?,?)', userId, start, until)
  }

  /** The owner brought their Qali home early: that week does not count. */
  function stopped(userId) {
    if (!practice) return
    db.run('UPDATE weeks SET ended = ? WHERE user_id = ? AND ended IS NULL AND until > ?', now(), userId, now())
  }

  /** Number everyone who has finished a full week with a stamp in it, in the order they finished. */
  function check() {
    if (!practice) return 0
    let added = 0
    const done = db.all(`SELECT w.user_id, MIN(w.until) AS done, x.address FROM weeks w JOIN wanderers x ON x.user_id = w.user_id
      WHERE w.until <= ? AND w.until - w.start >= ? AND (w.ended IS NULL OR w.ended >= w.until)
        AND EXISTS (SELECT 1 FROM trips t WHERE t.user_id = w.user_id AND t.ok = 1 AND t.at >= w.start AND t.at <= w.until)
        AND w.user_id NOT IN (SELECT user_id FROM founders)
      GROUP BY w.user_id ORDER BY done ASC, w.user_id ASC`, now(), FULL)
    for (const d of done) {
      const n = (db.get('SELECT MAX(n) AS n FROM founders')?.n || 0) + 1
      if (n > FOUNDERS) break
      db.run('INSERT OR IGNORE INTO founders (user_id, n, address, at) VALUES (?,?,?,?)', d.user_id, n, d.address, d.done)
      added++
    }
    return added
  }

  /** Where one person stands: their number, or how far into a qualifying week they are. */
  function of(userId) {
    const f = db.get('SELECT n FROM founders WHERE user_id = ?', userId)
    const taken = db.get('SELECT COUNT(*) AS c FROM founders')?.c || 0
    const week = db.get('SELECT start, until FROM weeks WHERE user_id = ? AND ended IS NULL AND until > ? ORDER BY id DESC LIMIT 1', userId, now())
    const stamped = week ? !!db.get('SELECT 1 AS x FROM trips WHERE user_id = ? AND ok = 1 AND at >= ?', userId, week.start) : false
    return { practice, n: f?.n || 0, left: Math.max(0, FOUNDERS - taken), week: week ? { until: week.until, stamped, full: week.until - week.start >= FULL } : null }
  }

  const list = () => db.all('SELECT n, address, at FROM founders ORDER BY n')
  return { started, stopped, check, of, list }
}
