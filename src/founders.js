// Founding Explorers: the first people whose Qali explores for three days in the testnet practice round
// and gets three stamps. Each gets a number in the order they finish, and on mainnet
// day one collects a numbered Founding Explorer stamp. The list and numbers are kept here until then.

export const FOUNDERS = 100
const DAY = 86400
export const DAYS = 3, STAMPS = 3
const NEED = DAYS * DAY - 2 * 3600 // three days of exploring, with a little room for when the approval was signed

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

  /** The owner brought their Qali home: the week ends here (it still counts if day three was reached). */
  function stopped(userId) {
    if (!practice) return
    db.run('UPDATE weeks SET ended = ? WHERE user_id = ? AND ended IS NULL AND until > ?', now(), userId, now())
  }

  /** When a week of exploring earned a place: day three reached, three stamps in, not brought home before then. */
  function finished(w, at = now()) {
    const end = Math.min(w.ended ?? w.until, w.until), day3 = w.start + NEED
    if (end < day3 || at < day3) return 0
    const third = db.get('SELECT at FROM trips WHERE user_id = ? AND ok = 1 AND at >= ? AND at <= ? ORDER BY at LIMIT 1 OFFSET ?', w.user_id, w.start, Math.min(end, at), STAMPS - 1)
    return third ? Math.max(day3, third.at) : 0
  }

  /** Number everyone who has earned a place, in the order they earned it. */
  function check() {
    if (!practice) return 0
    const have = new Set(db.all('SELECT user_id FROM founders').map((f) => f.user_id))
    const best = new Map()
    for (const w of db.all('SELECT w.*, x.address FROM weeks w JOIN wanderers x ON x.user_id = w.user_id')) {
      if (have.has(w.user_id)) continue
      const done = finished(w)
      if (done && (!best.has(w.user_id) || done < best.get(w.user_id).done)) best.set(w.user_id, { user_id: w.user_id, address: w.address, done })
    }
    let added = 0
    for (const d of [...best.values()].sort((x, y) => x.done - y.done || x.user_id - y.user_id)) {
      const n = (db.get('SELECT MAX(n) AS n FROM founders')?.n || 0) + 1
      if (n > FOUNDERS) break
      db.run('INSERT OR IGNORE INTO founders (user_id, n, address, at) VALUES (?,?,?,?)', d.user_id, n, d.address, d.done)
      added++
    }
    return added
  }

  /** Where one person stands: their number, or how far into the current week they are. */
  function of(userId) {
    const f = db.get('SELECT n FROM founders WHERE user_id = ?', userId)
    const taken = db.get('SELECT COUNT(*) AS c FROM founders')?.c || 0
    const w = db.get('SELECT start, until FROM weeks WHERE user_id = ? AND ended IS NULL AND until > ? ORDER BY id DESC LIMIT 1', userId, now())
    const stamps = w ? db.get('SELECT COUNT(*) AS c FROM trips WHERE user_id = ? AND ok = 1 AND at >= ?', userId, w.start)?.c || 0 : 0
    return { practice, n: f?.n || 0, left: Math.max(0, FOUNDERS - taken), week: w && w.until - w.start >= NEED ? { day3: w.start + NEED, stamps: Math.min(stamps, STAMPS) } : null }
  }

  const list = () => db.all('SELECT n, address, at FROM founders ORDER BY n')
  return { started, stopped, check, of, list }
}
