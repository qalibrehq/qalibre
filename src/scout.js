// Qali goes first. Every new launch on Robinhood Chain gets a visit: Qali reads who holds it, whether the builder
// sold, the wallets the builder sent tokens to, the builder's past launches and what the code can do, then decides
// (gate.js) and writes a postcard. It goes back when something real happens there (journey.js).
// Every fact comes from the chain. The model only writes the two sentences in Qali's voice, and never a number.
import { getAddress } from 'viem'
import { head, rpc, labels, onLane, setRescue, TOO_MANY, MOONA_START } from './chain.js'
import { inspect } from './inspect.js'
import { holders } from './holders.js'
import { snapshot } from './snapshot.js'
import { sellTest, poolsAmong } from './selltest.js'
import { liquidity } from './liquidity.js'
import { fundingTrail, paidLane } from './funding.js'
import { keyHolder } from './keyholder.js'

const HOLDER_READS = ['eth_getLogs', 'eth_getCode', 'eth_getTransactionReceipt', 'eth_blockNumber']
import { origin, isCollection } from './origin.js'
import { check, checkPlace } from './gate.js'
import { format, imagine, paint } from './visit.js'

const now = () => Math.floor(Date.now() / 1000)
const num = (x) => typeof x === 'number' && Number.isFinite(x)
// Illustrations Qali can send home from. The scene is picked from the token address, so a place always looks the same.
export const SCENES = ['market', 'harbour', 'garden']
export const LAUNCHER = 100

// Paintings for places that are not tokens. Picked from the address, so a place always looks the same.
const PLACE_SCENES = {
  app: ['a tidy little workshop of brass gears, glowing blueprints and wooden shelves, morning light through tall windows', 'a quiet engine room with polished pipes, dials and warm lamps, a small open doorway', 'a sunny courtyard with a clockwork fountain and a small open workshop door'],
  nft: ['a bright little gallery with framed paintings on white walls under a soft skylight', 'a cosy art studio with easels, canvases and paint pots by a big window', 'a small museum hall with framed pictures and a polished wooden floor'],
  multi: ["a cosy collector's shop with shelves of small treasures and warm lamps", 'a market stall full of trinkets, badges and small boxes under a striped awning', 'a little cabinet of curiosities with glass cases and soft light'],
}

export function scouts(db) {
  setRescue(() => paidLane(db))
  db.run(`CREATE TABLE IF NOT EXISTS scouts (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    token   TEXT NOT NULL,
    kind    TEXT NOT NULL,
    at      INTEGER NOT NULL,
    go      INTEGER NOT NULL,
    format  TEXT NOT NULL,
    reasons TEXT NOT NULL,
    flags   TEXT NOT NULL,
    facts   TEXT NOT NULL,
    story   TEXT,
    symbol  TEXT,
    name    TEXT
  )`)
  db.run('CREATE INDEX IF NOT EXISTS scouts_token ON scouts (token, kind)')
  db.run('CREATE INDEX IF NOT EXISTS scouts_at ON scouts (at)')
  db.run('CREATE TABLE IF NOT EXISTS art (scout_id INTEGER PRIMARY KEY, img TEXT NOT NULL)')
  db.run('CREATE TABLE IF NOT EXISTS quiet (token TEXT PRIMARY KEY, at INTEGER NOT NULL)')
  db.run('CREATE TABLE IF NOT EXISTS sent (user_id INTEGER NOT NULL, scout_id INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, scout_id))')
  // Where a postcard came from: NULL for Qali's own discoveries, 'sent' when someone sent Qali there. Sent postcards
  // work and can be shared, but only Qali's own discoveries go in the public feeds and on the map.
  try { db.run('ALTER TABLE scouts ADD COLUMN src TEXT') } catch {}
  if (!db.meta('scouts_src_v1')) {
    // Second looks only ever come from someone sending Qali; then places only ever reached by someone sending Qali.
    db.run(`UPDATE scouts SET src = 'sent' WHERE src IS NULL AND facts LIKE '%"key":"again"%'`)
    db.run("UPDATE scouts SET src = 'sent' WHERE src IS NULL AND id IN (SELECT scout_id FROM sent) AND token NOT IN (SELECT token FROM scouts WHERE src IS NULL AND id NOT IN (SELECT scout_id FROM sent))")
    db.meta('scouts_src_v1', 1)
  }
  // Tokens Qali's own scout never reads (not from Pons, no app or collection): those postcards came from someone sending Qali.
  if (!db.meta('scouts_src_v2')) {
    db.run("UPDATE scouts SET src = 'sent' WHERE src IS NULL AND json_extract(facts, '$.type') IS NULL AND json_extract(facts, '$.pons') = 0")
    db.meta('scouts_src_v2', 1)
  }
  // Qali's own discoveries that went out as a failed read: off the feeds, and the scout reads them again from fresh.
  if (!db.meta('scouts_src_v3')) {
    db.run("UPDATE scouts SET src = 'retry' WHERE src IS NULL AND kind = 'first' AND go = 0 AND json_extract(facts, '$.type') IS NULL AND json_extract(facts, '$.pons') = 1 AND json_extract(facts, '$.holders') IS NULL")
    db.meta('scouts_src_v3', 1)
  }

  // Places that are not tokens are read by discover.js, which tells the scout which addresses those are.
  let places = null
  const usePlaces = (p) => { places = p }
  // What explorers proved on the chain about places Qali passed (catches.js), read on every visit.
  let caught = null
  const useCatches = (c) => { caught = c }
  const withCatches = (f) => (caught && f?.token ? Object.assign(f, caught.about(f.token, f.creator || f.deployer || null)) : f)

  const info = (token) => db.get('SELECT address, first_block, symbol, name, creator, creator_src, curve FROM tokens WHERE address = ? COLLATE NOCASE', token)

  /** The builder's record, from the places Qali already visited: how many tokens this wallet launched, and how often it sold. */
  function record(creator, token) {
    const launched = db.get('SELECT COUNT(*) AS n FROM tokens WHERE creator = ? COLLATE NOCASE', creator)?.n || 0
    const seen = db.all("SELECT token, facts FROM scouts WHERE kind = 'first' AND token != ? COLLATE NOCASE", token)
      .map((r) => JSON.parse(r.facts)).filter((f) => f.creator && f.creator.toLowerCase() === creator.toLowerCase())
    const sold = seen.filter((f) => f.devSold).length
    // A wallet that has launched a hundred tokens or more is a launch service making tokens for other people, not the
    // builder: Qali says so instead of blaming the service for every token it made.
    return { devLaunches: launched, devRugRate: seen.length ? sold / seen.length : 0, devSeen: seen.length, launcher: launched >= LAUNCHER || undefined }
  }

  /** A chain read that fails is tried once more after a pause, because the RPC refuses reads while the scout is
   *  busy, and a failed read turns into "Qali could not see" on a postcard. Each failure goes to the log with its
   *  reason. A token too big to read is not tried again. */
  async function again(what, fn) {
    for (let i = 0; ; i++) {
      try { return await fn() } catch (e) {
        console.log(`read ${what} failed${i ? ' again' : ''}:`, e.message)
        if (i || e.message === TOO_MANY) return null
        await new Promise((r) => setTimeout(r, 4000))
      }
    }
  }

  /** Read one place from the chain. Facts Qali could not read stay missing, and gate.js counts a missing fact as a failed check. */
  async function read(address) {
    if (places?.isPlace(address)) return withCatches(await places.read(address))
    const token = getAddress(address)
    const row = info(token)
    const top = await head()
    // Pons and Moona name the builder and the launch block in their own launch logs. Anything else (a token Qali only
    // met through a pool, with the contract owner as its "creator"): find its first mint, which gives the real launch
    // block and the wallet that deployed it, and read everything from there.
    const launchpad = row?.creator_src === 'pons' || row?.creator_src === 'moona'
    const born = launchpad ? null : await again('origin ' + token, () => origin(token, top))
    // The index often has a pool for a token before it has its name, so read the name whenever it is missing.
    const tag = row?.symbol && row?.name ? null : (await labels([token]).catch(() => []))[0] || null
    if (!row && places && await isCollection(token)) {
      return withCatches(await places.read(token, born && { type: 'nft', block: born.block, deployer: born.maker, at: born.at, name: tag?.name || null }))
    }
    const from = launchpad ? row.first_block : born?.block ?? row?.first_block ?? Math.max(0, top - 5_250_000)
    const creator = launchpad ? row.creator : born?.maker || row?.creator || null
    const curves = row?.curve ? [row.curve] : []
    // A token too busy to rebuild from its whole history is read another way (snapshot.js): the builder's own
    // transfers and today's balances. The builder answer is exact there; the holder count is a floor.
    const readHolders = async () => {
      try {
        const h = await holders(token, from, top, creator, curves)
        return h || (born ? await snapshot(token, from, top, creator, curves) : null)
      } catch (e) {
        if (e.message !== TOO_MANY) throw e
        return snapshot(token, from, top, creator, curves)
      }
    }
    // Reads that failed because a server did (not because the chain had nothing to say). keep() holds a postcard
    // back when these are the only reason it would turn a place away.
    const failed = []
    const [code, h, blk, liq] = await Promise.all([
      inspect(token).catch((e) => { console.log('inspect ' + token + ' failed:', e.message); failed.push('code'); return null }),
      // Holder history is log searches: cheap on the paid lane, and the public RPC turns busy servers away. The wide
      // batches of balance reads in a snapshot stay off it, since they are most of the cost.
      onLane(paidLane(db, HOLDER_READS), () => again('holders ' + token, readHolders)),
      rpc(['eth_getBlockByNumber', ['0x' + from.toString(16), false]]).catch(() => null),
      // Who can pull the money out of its main pool (liquidity.js). A read that failed stays missing.
      onLane(paidLane(db), () => liquidity(token, top, creator)).catch((e) => { console.log('liquidity ' + token + ' failed:', e.message); failed.push('liquidity'); return null }),
    ])
    const f = {
      token, symbol: row?.symbol || tag?.symbol || null, name: row?.name || tag?.name || null, creator, pons: row?.creator_src === 'pons', moona: row?.creator_src === 'moona' || undefined,
      sampled: h?.sampled || undefined,
      ...(liq && !liq.empty ? { liqWallet: liq.walletShare, liqWalletIsBuilder: liq.walletIsBuilder || undefined, liqBuilderPulled: liq.builderPulled || undefined, liqInContracts: liq.inContracts } : {}),
      contract: code?.contract ?? null,
      livePowers: code?.contract ? code.live : undefined,
      // Who holds the upgrade key (keyholder.js): null when nobody can replace the code, missing when the read failed.
      ...(code?.contract && code.live.some((p) => p.key === 'upgrade') ? { key: await keyHolder(code, creator).catch(() => { failed.push('key'); return undefined }) } : {}),
      ageHours: blk?.timestamp ? Math.max(0, (now() - Number(BigInt(blk.timestamp))) / 3600) : null,
    }
    if (h) {
      Object.assign(f, { holders: h.holders, top10: h.top10, ...(h.sampled ? { top10Floor: h.top10Floor } : {}), inPool: h.inPool, ...(h.inVaults ? { inVaults: h.inVaults, bigVault: h.bigVault } : {}), launchBlockShare: h.launchBlockShare, flippers: h.trades.flippers, buyers: h.trades.buyers, sellers: h.trades.sellers })
      // Builder facts only mean something when Qali knows who the builder is.
      if (creator) Object.assign(f, { dev: h.dev, locked: h.locked || undefined, fromDev: h.fromDev, fromDevShare: h.fromDevShare, devSold: h.trades.devSold }, record(creator, token))
      // The sell test: a simulated sale by a fresh wallet, with tokens from a real holder (not the builder, whom a
      // token can quietly exempt). Only what the simulation proves is kept; a test that could not run stays missing.
      const top = h.top || []
      const wallets = top.filter((x) => !x.contract && x.wallet !== creator).map((x) => x.wallet)
      // The sale test and the liquidity check read through the paid lane when there is one: the public RPC turns
      // busy servers away, and a check that cannot be read is left off the postcard.
      const pools = await onLane(paidLane(db), () => poolsAmong(top.filter((x) => x.contract).map((x) => x.wallet))).catch(() => [])
      const sale = await onLane(paidLane(db), () => sellTest(token, wallets, [...pools, ...curves])).catch(() => null)
      if (sale?.tested) Object.assign(f, { sellBlocked: sale.blocked, sellTax: sale.sellTax, walletTax: sale.walletTax })
      // Who paid for the builder's wallet (funding.js), read within a hard spending cap. Skipped for launch services,
      // whose wallet says nothing about the person behind a token.
      if (creator && !f.launcher) {
        const trail = await fundingTrail(db, creator, (w) => record(w, token)).catch((e) => { if (!/NO_ARCHIVE|ARCHIVE_BUDGET/.test(e.message)) console.log('funding ' + token + ' failed:', e.message); return null })
        if (trail) Object.assign(f, trail)
      }
    }
    if (!h) failed.push('holders')
    if (!launchpad && !born) failed.push('origin')
    // Kept off the stored facts (not enumerable), so it never reaches a postcard.
    Object.defineProperty(f, 'unread', { value: failed, enumerable: false })
    return withCatches(f)
  }

  /** True when a server failure is the only reason Qali would turn a token back: every reason is a "could not"
   *  and some read failed. That is a visit to finish later, not a finding. A real red flag is always published. */
  const unfinished = (f, c = check(f)) => !f.type && !c.go && f.unread?.length > 0 && c.reasons.every((r) => /^Qali could not/.test(r))

  // A return keeps the painting from the first visit, so the free painting quota goes to new places.
  const reuseArt = (token, id) => {
    const a = db.get("SELECT a.img FROM art a JOIN scouts s ON s.id = a.scout_id WHERE s.token = ? COLLATE NOCASE AND s.kind = 'first' ORDER BY s.id ASC LIMIT 1", token)
    if (a) db.run('INSERT OR REPLACE INTO art (scout_id, img) VALUES (?, ?)', id, a.img)
  }
  /** Visit a place and keep the postcard. `kind` is 'first' or 'return'. */
  const visit = async (address, kind = 'first', src = null) => keep(await read(address), kind, src)
  async function keep(f, kind, src = null) {
    if (f.type) return keepPlace(f, kind, src)
    const c = check(f)
    if (unfinished(f, c)) throw unread('Qali is still reading this place: a server it reads from was busy. Try again in a few minutes.')
    const fmt = format(f)
    const told = await imagine(f).catch(() => null)
    const story = told?.story || null
    const r = db.get('INSERT INTO scouts (token, kind, at, go, format, reasons, flags, facts, story, symbol, name, src) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id',
      f.token, kind, now(), c.go ? 1 : 0, fmt, JSON.stringify(c.reasons), JSON.stringify(c.flags), JSON.stringify(f), story, f.symbol, f.name, src)
    // Each place Qali went into gets its own painting, up to a daily limit that fits the free image quota.
    // Places it turned back from keep the stock scene, so the quota goes to the postcards people see first.
    if (kind === 'return') { reuseArt(f.token, r.id); return get(r.id) }
    const day = 'paint_' + new Date().toISOString().slice(0, 10)
    const used = Number(db.meta(day) || 0)
    if (c.go && told?.scene && used < Number(process.env.PAINT_PER_DAY || 60)) {
      db.meta(day, used + 1)
      const img = await paint(told.scene).catch(() => null)
      if (img) db.run('INSERT OR REPLACE INTO art (scout_id, img) VALUES (?, ?)', r.id, img)
    }
    return get(r.id)
  }
  /** A postcard from a place that is not a token. Every line on it comes from the facts; the painting fits the kind of place. */
  async function keepPlace(f, kind, src = null) {
    const c = checkPlace(f)
    const r = db.get('INSERT INTO scouts (token, kind, at, go, format, reasons, flags, facts, story, symbol, name, src) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id',
      f.token, kind, now(), c.go ? 1 : 0, c.go ? 'postcard' : 'turnedback', JSON.stringify(c.reasons), JSON.stringify(c.flags), JSON.stringify(f), null, null, f.name, src)
    if (kind === 'return') { reuseArt(f.token, r.id); return get(r.id) }
    const day = 'paint_' + new Date().toISOString().slice(0, 10)
    const used = Number(db.meta(day) || 0)
    if (c.go && used < Number(process.env.PAINT_PER_DAY || 60)) {
      db.meta(day, used + 1)
      const list = PLACE_SCENES[f.type] || PLACE_SCENES.app
      const img = await paint(list[parseInt(f.token.slice(-4), 16) % list.length] + ', an empty room with nobody inside, no people, no figures, no statues').catch(() => null)
      if (img) db.run('INSERT OR REPLACE INTO art (scout_id, img) VALUES (?, ?)', r.id, img)
    }
    return get(r.id)
  }
  const art = (id) => db.get('SELECT img FROM art WHERE scout_id = ?', id)?.img || null

  const shape = (r) => r && ({ ...r, painted: !!db.get('SELECT 1 FROM art WHERE scout_id = ?', r.id), go: !!r.go, reasons: JSON.parse(r.reasons), flags: JSON.parse(r.flags), facts: JSON.parse(r.facts), scene: SCENES[parseInt(r.token.slice(-4), 16) % SCENES.length] })
  const get = (id) => shape(db.get('SELECT * FROM scouts WHERE id = ?', id))
  // A token Qali could not read (no holders) is a failed read, not a finding: it never goes in the public feeds or stats.
  const READ = "NOT (go = 0 AND json_extract(facts, '$.type') IS NULL AND json_extract(facts, '$.holders') IS NULL)"
  const latest = (n = 30) => db.all(`SELECT * FROM scouts WHERE format != 'closed' AND src IS NULL AND ${READ} ORDER BY at DESC LIMIT ?`, n).map(shape)
  const ofToken = (token) => db.all('SELECT * FROM scouts WHERE token = ? COLLATE NOCASE ORDER BY at ASC', token).map(shape)
  const mine = (userId, n = 40) => db.all('SELECT s.* FROM scouts s JOIN sent v ON v.scout_id = s.id WHERE v.user_id = ? ORDER BY v.at DESC LIMIT ?', userId, n).map(shape)

  /** A look that found nothing to judge. `unread` is set, so the caller can show the message instead of an error. */
  const unread = (msg) => Object.assign(new Error(msg), { unread: true })
  /** Visit a place unless Qali was there in the last hour, in which case the same postcard comes back. */
  async function look(address) {
    const token = getAddress(address)
    // A look from the last hour is shown again, unless Qali could not read the place then: that one is tried afresh.
    const fresh = db.get('SELECT id, reasons FROM scouts WHERE token = ? AND at > ? ORDER BY at DESC LIMIT 1', token, now() - 3600)
    if (fresh && !/could not/i.test(fresh.reasons || '')) return get(fresh.id)
    const firsts = ofToken(token).filter((x) => x.kind === 'first')
    const before = firsts.find((x) => x.go) || firsts[0]
    // Never in yet (every earlier look turned back): this look is a first visit, not a "still fine". A read that
    // failed, or a launch too young to judge, is said plainly and kept off the record, never a "Turned back" card.
    if (!before || !before.go) {
      const f = await read(token)
      if (!f.type && !num(f.holders)) throw unread('Qali could not read this place right now. Try again in a little while.')
      if (!f.type && f.holders < 10 && (f.ageHours ?? 0) < 24) throw unread('It is too early to tell: fewer than ten wallets are in yet. Send Qali again in a few hours.')
      return keep(f, 'first', 'sent')
    }
    // Someone sent Qali back to a place it knows: a second look, said as such, never "a week later".
    const f = await read(token)
    f.milestone = { key: 'again', was: before.facts?.type ? before.facts.uses ?? null : before.facts?.holders ?? null, since: before.at }
    return keep(f, 'return', 'sent')
  }

  /** A person sends their Qali to a place; it goes on their watchlist and in their Passport. */
  async function send(userId, address) {
    const s = await look(address)
    db.run('INSERT OR IGNORE INTO sent (user_id, scout_id, at) VALUES (?,?,?)', userId, s.id, now())
    return s
  }

  /** One run of the loop: visit the newest launches Qali has not seen. Returns to stamped places are in journey.js. */
  async function tick({ fresh = 3, maxAgeBlocks = 750_000 } = {}) {
    const top = await head()
    const seen = new Set(db.all("SELECT DISTINCT token FROM scouts WHERE kind = 'first' AND src IS NULL").map((r) => r.token.toLowerCase()))
    const hush = new Set(db.all('SELECT token FROM quiet WHERE at > ?', now() - 3 * 3600).map((r) => r.token.toLowerCase()))
    const todo = db.all("SELECT address FROM tokens WHERE creator_src IN ('pons', 'moona') AND first_block > ? AND NOT (creator_src = 'moona' AND first_block < ?) ORDER BY first_block DESC LIMIT 60", top - maxAgeBlocks, MOONA_START)
      .map((r) => r.address).filter((a) => !seen.has(a.toLowerCase()) && !hush.has(a.toLowerCase())).slice(0, fresh)
    // A launch with fewer than ten holders has nothing to report yet: look again in three hours, for its first day.
    for (const a of todo) {
      try {
        const f = await read(a)
        if (num(f.holders) && f.holders < 10 && (f.ageHours ?? 0) < 24) { db.run('INSERT INTO quiet (token, at) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET at = excluded.at', a, now()); continue }
        // The chain could not be read this time (holders missing): no postcard about a failed read. Look again in three hours.
        if (!num(f.holders)) { db.run('INSERT INTO quiet (token, at) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET at = excluded.at', a, now()); continue }
        await keep(f, 'first')
      } catch (e) {
        // Unfinished (a server failed): no postcard, and the place is tried again later instead of being marked seen.
        if (e.unread) db.run('INSERT INTO quiet (token, at) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET at = excluded.at', a, now() - 2 * 3600)
        console.log('scout failed', a, e.message)
      }
    }
    return { visited: todo.length }
  }

  /** The newest postcard for a place, or null. */
  const place = (token) => shape(db.get('SELECT * FROM scouts WHERE token = ? COLLATE NOCASE ORDER BY at DESC LIMIT 1', token))

  /** The places a person sent Qali to, newest postcard for each. */
  const watch = (userId, n = 12) => db.all('SELECT * FROM scouts WHERE id IN (SELECT MAX(id) FROM scouts WHERE token IN (SELECT s.token FROM sent v JOIN scouts s ON s.id = v.scout_id WHERE v.user_id = ?) GROUP BY token) ORDER BY at DESC LIMIT ?', userId, n).map(shape)

  /** Robinhood Chain today: new launches, how many Qali checked, how many it turned back, and the reason it gave most. */
  function stats() {
    const top = db.get("SELECT MAX(first_block) AS b FROM tokens WHERE creator_src = 'pons'")?.b || 0
    const launches = db.get("SELECT COUNT(*) AS n FROM tokens WHERE creator_src = 'pons' AND first_block > ?", top - 750_000)?.n || 0
    const day = db.all(`SELECT go, reasons FROM scouts WHERE at > ? AND format != 'closed' AND src IS NULL AND ${READ}`, now() - 86400)
    const tally = {}
    for (const r of day) if (!r.go) for (const x of JSON.parse(r.reasons)) tally[x] = (tally[x] || 0) + 1
    const reason = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0] || null
    const back = day.filter((r) => !r.go).length
    return { launches, checked: day.length, passed: day.length - back, back, reason }
  }

  const counts = (userId) => {
    const s = db.get('SELECT COUNT(*) AS n, SUM(s.go) AS ok FROM sent v JOIN scouts s ON s.id = v.scout_id WHERE v.user_id = ?', userId)
    return { places: s?.n || 0, safe: s?.ok || 0 }
  }

  /** Would this place pass now? The same checks as a first visit. */
  const judge = (f) => (f.type ? checkPlace(f) : check(f))

  /** Once: postcards saved before the name fix, with no token name, get it from the chain. Only empty names change. */
  async function fillNames() {
    if (db.meta('names_filled_v1')) return
    const todo = db.all("SELECT DISTINCT token FROM scouts WHERE (name IS NULL OR symbol IS NULL) AND json_extract(facts, '$.type') IS NULL LIMIT 300").map((r) => r.token)
    let n = 0
    for (const t of todo.length ? await labels(todo) : []) {
      if (!t?.symbol && !t?.name) continue
      n += db.run("UPDATE scouts SET symbol = COALESCE(symbol, ?), name = COALESCE(name, ?), facts = json_set(facts, '$.symbol', COALESCE(json_extract(facts, '$.symbol'), ?), '$.name', COALESCE(json_extract(facts, '$.name'), ?)) WHERE token = ? COLLATE NOCASE AND (name IS NULL OR symbol IS NULL)",
        t.symbol || null, t.name || null, t.symbol || null, t.name || null, t.token).changes || 0
    }
    db.meta('names_filled_v1', String(Date.now()))
    console.log('names filled on', n, 'postcards of', todo.length, 'tokens')
  }
  return { read, visit, look, send, tick, get, latest, ofToken, mine, counts, art, place, watch, stats, usePlaces, useCatches, judge, keepAs: keep, fillNames, unfinished }
}
