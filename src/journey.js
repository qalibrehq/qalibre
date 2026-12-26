// What keeps a Qali's journey going after the first stamp.
//   - Milestones: Qali goes back to places it stamped when something real happened there (the place grew past
//     100 or 1,000 wallets or uses, or it is still standing a month on), and sends a "back again" postcard.
//     If a place that passed now fails a check, Qali says so on the way back too.
//   - Streaks: days in a row with at least one stamp. Seven days in a row earns one extra trip a day.
//   - Early finders: explorers ranked by how many places they reached among the first ten visitors that later grew.
//   - Picks: the person chooses where Qali goes next, from the places that passed today.
// Every number here comes from the chain (postcards and trips already stored); nothing is estimated.

const now = () => Math.floor(Date.now() / 1000)
const DAY = 86400
const num = (x) => typeof x === 'number' && Number.isFinite(x)

/** Milestones, biggest first. `size` is wallets for tokens and uses for apps and collections. */
export const MILESTONES = [
  { key: 'size10000', size: 10000 },
  { key: 'size1000', size: 1000 },
  { key: 'size100', size: 100 },
  { key: 'month', age: 30 * DAY },
]
/** An early find: one of the first EARLY visitors, at a place that now has GREW or more wallets or uses. */
export const EARLY = 10
export const GREW = 100

/** How big a place is, from its facts: holders for tokens, uses for apps and collections. */
export const sizeOf = (f = {}) => (f.type ? (num(f.uses) ? f.uses : null) : num(f.holders) ? f.holders : null)

/** The milestones a place has reached now, given its facts and when Qali first saw it. */
export function reached(f, firstAt, t = now()) {
  const size = sizeOf(f)
  return MILESTONES.filter((m) => (m.size ? num(size) && size >= m.size : t - firstAt >= m.age)).map((m) => m.key)
}

/** Days in a row (UTC) with at least one stamp, counting back from today, or from yesterday if none yet today. */
export function streakOf(times, t = now()) {
  const days = new Set(times.map((x) => Math.floor(x / DAY)))
  let d = Math.floor(t / DAY)
  if (!days.has(d)) d--
  let n = 0
  while (days.has(d)) { n++; d-- }
  return n
}

/**
 * Taste: what a place is like, in three plain ways. Each pick or send teaches a Qali which of these its owner likes.
 * kind: token, app, nft (art) or multi (collections) · age: new (under a day old when Qali found it) or settled ·
 * crowd: quiet (under 50 wallets or uses) or busy.
 */
export function traits(s) {
  const f = s?.facts || {}
  const size = sizeOf(f)
  return {
    kind: f.type || 'token',
    age: typeof f.ageHours === 'number' ? (f.ageHours < 24 ? 'new' : 'settled') : null,
    crowd: typeof size === 'number' ? (size < 50 ? 'quiet' : 'busy') : null,
  }
}
const TASTE_WORDS = {
  kind: { token: 'tokens', app: 'apps', nft: 'art collections', multi: 'collections' },
  age: { new: 'brand-new launches', settled: 'places that have been around a little' },
  crowd: { quiet: 'quiet early spots', busy: 'busy places' },
}
const VALUES = { kind: ['token', 'app', 'nft', 'multi'], age: ['new', 'settled'], crowd: ['quiet', 'busy'] }
/** Signals needed before a Qali changes its order. Fewer than this and every Qali explores the same way. */
export const TASTE_MIN = 3
const HALF_LIFE = 14 * DAY

/** A taste from signals [{traits, at}]: weights per trait, a score for any place, and what it leans toward in words. */
export function tasteOf(signals, t = now()) {
  const w = { kind: {}, age: {}, crowd: {} }
  let n = 0
  for (const sg of signals) {
    const k = Math.pow(0.5, Math.max(0, t - sg.at) / HALF_LIFE)
    n++
    for (const dim of Object.keys(w)) { const v = sg.traits[dim]; if (v) w[dim][v] = (w[dim][v] || 0) + k }
  }
  const share = (dim, v) => { const tot = Object.values(w[dim]).reduce((a, b) => a + b, 0); return ((w[dim][v] || 0) + 1) / (tot + VALUES[dim].length) }
  const score = (s) => { const tr = traits(s); return Object.keys(w).reduce((a, dim) => a + (tr[dim] ? Math.log(share(dim, tr[dim])) : Math.log(1 / VALUES[dim].length)), 0) }
  const lean = []
  if (n >= TASTE_MIN) for (const dim of Object.keys(w)) {
    const tot = Object.values(w[dim]).reduce((a, b) => a + b, 0)
    const top = Object.entries(w[dim]).sort((a, b) => b[1] - a[1])[0]
    if (top && tot > 0 && top[1] / tot >= 0.6) lean.push(TASTE_WORDS[dim][top[0]])
  }
  return { n, ready: n >= TASTE_MIN, score, lean }
}

export function journey(db, { scouts }) {
  db.run('CREATE TABLE IF NOT EXISTS marks (token TEXT NOT NULL, key TEXT NOT NULL, at INTEGER NOT NULL, scout_id INTEGER, PRIMARY KEY (token, key))')
  db.run('CREATE TABLE IF NOT EXISTS rechecks (token TEXT PRIMARY KEY, at INTEGER NOT NULL)')
  db.run('CREATE TABLE IF NOT EXISTS picks (user_id INTEGER PRIMARY KEY, token TEXT NOT NULL, at INTEGER NOT NULL)')
  // Every place a person picks or sends their Qali to, kept as the traits of the place: that is all taste needs.
  db.run('CREATE TABLE IF NOT EXISTS likes (user_id INTEGER NOT NULL, token TEXT NOT NULL, traits TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, token))')
  const hasTrips = () => !!db.get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'trips'")

  /**
   * Go back to places that explorers stamped and see what happened. A new milestone, or a place that no longer
   * passes, becomes a "back again" postcard. Each place is re-read at most twice a day; `n` places per run.
   */
  async function returns(n = 2) {
    if (!hasTrips()) return 0
    const list = db.all(`SELECT s.token, MIN(s.at) AS first FROM scouts s
      WHERE s.kind = 'first' AND s.go = 1 AND s.at > ?
        AND s.token IN (SELECT token FROM trips WHERE ok = 1)
        AND s.token NOT IN (SELECT token FROM rechecks WHERE at > ?)
      GROUP BY s.token ORDER BY (SELECT at FROM rechecks r WHERE r.token = s.token) ASC NULLS FIRST, first ASC LIMIT ?`,
    now() - 90 * DAY, now() - DAY / 2, n)
    let sent = 0
    for (const { token, first } of list) {
      db.run('INSERT INTO rechecks (token, at) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET at = excluded.at', token, now())
      try {
        const f = await scouts.read(token)
        const had = new Set(db.all('SELECT key FROM marks WHERE token = ?', token).map((r) => r.key))
        const was = scouts.ofToken(token).find((x) => x.kind === 'first')
        const wasSize = sizeOf(was?.facts)
        // A size it already had on the first visit is not news: mark it quietly so it never comes back as "it grew".
        for (const m of MILESTONES) if (m.size && typeof wasSize === 'number' && wasSize >= m.size && !had.has(m.key)) { db.run('INSERT OR IGNORE INTO marks (token, key, at) VALUES (?,?,?)', token, m.key, now()); had.add(m.key) }
        const fresh = reached(f, first).filter((k) => !had.has(k))
        // A place that passed but would not pass now: Qali tells its visitors, once. Only for something the chain
        // shows, never because a read failed this time ("Qali could not see…"): that is tried again later instead.
        const { go, reasons = [] } = scouts.judge(f)
        const real = reasons.some((r) => !/^(Qali could not|Nobody is there)/.test(r))
        const turned = !go && real && !had.has('turned')
        if (!go && !real) continue
        if (!fresh.length && !turned) continue
        const key = turned ? 'turned' : fresh[0]
        f.milestone = { key, was: wasSize, since: first }
        const s = await scouts.keepAs(f, 'return', was?.src ?? null)
        for (const k of turned ? ['turned'] : fresh) db.run('INSERT OR IGNORE INTO marks (token, key, at, scout_id) VALUES (?,?,?,?)', token, k, now(), s.id)
        sent++
      } catch (e) { console.log('milestone return failed', token, e.message) }
    }
    return sent
  }

  /** A person's streak: days in a row with a stamp. */
  const streak = (userId) => (hasTrips() ? streakOf(db.all('SELECT at FROM trips WHERE user_id = ? AND ok = 1 AND at > ?', userId, now() - 400 * DAY).map((r) => r.at)) : 0)
  /** Trips a day: three, and one more for a streak of seven days or longer. */
  const perDay = (userId, base = 3) => base + (streak(userId) >= 7 ? 1 : 0)

  /** How each place a person stamped is doing now: the newest size Qali read there. */
  function nowSize(tokens) {
    const out = new Map()
    for (const t of tokens) { const s = scouts.place(t); if (s) out.set(t.toLowerCase(), sizeOf(s.facts)) }
    return out
  }

  /** Explorers ranked by early finds that grew, then by stamps. Only Qali names are shown, never addresses. */
  function ranking(limit = 50) {
    if (!hasTrips()) return []
    const trips = db.all('SELECT t.user_id, t.token, t.visitor FROM trips t WHERE t.ok = 1')
    const size = nowSize([...new Set(trips.map((t) => t.token))])
    const by = new Map()
    for (const t of trips) {
      const r = by.get(t.user_id) || { user_id: t.user_id, stamps: 0, early: 0 }
      r.stamps++
      if (t.visitor && t.visitor <= EARLY && (size.get(t.token.toLowerCase()) ?? 0) >= GREW) r.early++
      by.set(t.user_id, r)
    }
    const names = new Map(db.all('SELECT user_id, name, scarf FROM wanderers').map((w) => [w.user_id, w]))
    return [...by.values()].filter((r) => names.has(r.user_id))
      .sort((a, b) => b.early - a.early || b.stamps - a.stamps || a.user_id - b.user_id)
      .slice(0, limit).map((r, i) => ({ rank: i + 1, ...r, name: names.get(r.user_id).name, scarf: names.get(r.user_id).scarf }))
  }
  /** One person's place in the ranking, or null before their first stamp. */
  const rankOf = (userId) => ranking(100000).find((r) => r.user_id === userId) || null

  /** Teach a Qali: its owner picked or sent it to this place. Once per place; the newest time counts. */
  const like = (userId, s) => s && db.run('INSERT INTO likes (user_id, token, traits, at) VALUES (?,?,?,?) ON CONFLICT(user_id, token) DO UPDATE SET at = excluded.at', userId, s.token, JSON.stringify(traits(s)), now())
  /** What a person's Qali has learned so far. */
  const taste = (userId) => tasteOf(db.all('SELECT traits, at FROM likes WHERE user_id = ? AND at > ?', userId, now() - 180 * DAY).map((r) => ({ traits: JSON.parse(r.traits), at: r.at })))
  /** Forget everything a Qali learned about its owner. */
  const forget = (userId) => db.run('DELETE FROM likes WHERE user_id = ?', userId)
  /** Places in the order this Qali would choose them: its owner's taste first once it has learned enough, newest first before that. */
  function order(userId, list) {
    const t = taste(userId)
    if (!t.ready) return list
    return list.map((s, i) => ({ s, i, k: t.score(s) })).sort((a, b) => b.k - a.k || a.i - b.i).map((x) => x.s)
  }

  /** Today's map: places that passed in the last two days that this Qali has not been to yet, in the order it would choose. */
  const map = (userId, n = 8) => order(userId, db.all(`SELECT id FROM scouts WHERE go = 1 AND kind = 'first' AND src IS NULL AND at > ?
      ${hasTrips() ? 'AND token NOT IN (SELECT token FROM trips WHERE user_id = ? AND ok = 1)' : 'AND ? IS NOT NULL'}
      ORDER BY at DESC LIMIT 40`, now() - 2 * DAY, userId).map((r) => scouts.get(r.id))).slice(0, n)

  /** The person picks where Qali goes next. Only a place that passed and is on today's map can be picked. */
  function pick(userId, token) {
    const s = map(userId, 50).find((x) => x.token.toLowerCase() === String(token).toLowerCase())
    if (!s) throw new Error('That place is not on today’s map.')
    like(userId, s)
    db.run('INSERT INTO picks (user_id, token, at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET token = excluded.token, at = excluded.at', userId, s.token, now())
    return s
  }
  const picked = (userId) => db.get('SELECT token FROM picks WHERE user_id = ?', userId)?.token || null
  const unpick = (userId) => db.run('DELETE FROM picks WHERE user_id = ?', userId)

  return { returns, streak, perDay, ranking, rankOf, nowSize, map, pick, picked, unpick, like, taste, forget, order }
}
