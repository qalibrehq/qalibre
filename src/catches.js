// Explorers catch what Qali missed. Someone pastes a transaction that shows a place Qali passed going bad: the builder
// selling, the code being swapped, or new tokens printed. Qali reads that transaction on the chain itself. If it shows
// what it claims, after Qali passed the place, Qali goes back with an honest postcard, the explorer's Passport gets the
// catch, and the maker's wallet is turned back on every place it makes after that, by every Qali. Without proof on the
// chain nothing happens. A catch is reputation only, never a reward.
import { getAddress } from 'viem'
import { rpc, POOL_MANAGER } from './chain.js'

const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
// Upgraded(address indexed implementation), the event every standard proxy emits when its code is replaced.
const UPGRADED = '0xbc7cd75a20ee27fd9adebab32041f755214dbc6bffa90cc0225b39da2e5c2d3b'
const ZERO = '0x0000000000000000000000000000000000000000'
const now = () => Math.floor(Date.now() / 1000)
const who = (t) => getAddress('0x' + t.slice(26))
const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

/** What each kind of catch says, in Qali's words. */
export const CAUGHT = {
  sold: 'the builder sold',
  swapped: 'its code was swapped',
  printed: 'new tokens were printed',
}

/**
 * What a mined transaction proves about one place, or null when it proves nothing.
 * `place` is { token, maker, pons }: the place's address, who made it, and whether it is a Pons launch.
 * Pure, so it can be tested without the chain.
 */
export function prove(receipt, place) {
  if (!receipt || receipt.status !== '0x1') return null
  const logs = (receipt.logs || []).filter((l) => same(l.address, place.token))
  if (logs.some((l) => l.topics?.[0] === UPGRADED)) return 'swapped'
  const moves = logs.filter((l) => l.topics?.[0] === TRANSFER && l.topics.length === 3)
  // A sell is the builder's tokens going into the pool in one transaction, counted net so a router cannot fake it.
  if (place.maker) {
    const net = new Map()
    for (const l of moves) {
      const f = who(l.topics[1]), t = who(l.topics[2]), v = BigInt(l.data)
      net.set(f, (net.get(f) || 0n) - v)
      net.set(t, (net.get(t) || 0n) + v)
    }
    if ((net.get(getAddress(place.maker)) || 0n) < 0n && (net.get(POOL_MANAGER) || 0n) > 0n) return 'sold'
  }
  // Printing is only news where the code could print at all: Pons launches never can.
  if (!place.pons && moves.some((l) => who(l.topics[1]) === ZERO && BigInt(l.data) > 0n)) return 'printed'
  return null
}

export function catches(db, { scouts }) {
  db.run(`CREATE TABLE IF NOT EXISTS catches (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id  INTEGER NOT NULL,
    token    TEXT NOT NULL,
    kind     TEXT NOT NULL,
    tx       TEXT NOT NULL UNIQUE,
    tx_at    INTEGER NOT NULL,
    maker    TEXT,
    scout_id INTEGER,
    at       INTEGER NOT NULL,
    UNIQUE (token, kind)
  )`)
  db.run('CREATE INDEX IF NOT EXISTS catches_user ON catches (user_id)')
  db.run('CREATE INDEX IF NOT EXISTS catches_maker ON catches (maker)')

  /** Who made a place: the launcher of a token, or the deployer of an app or collection. */
  const makerOf = (token) => {
    const t = db.get('SELECT creator FROM tokens WHERE address = ? COLLATE NOCASE', token)?.creator
    if (t) return t
    try { return db.get('SELECT deployer FROM contracts WHERE address = ? COLLATE NOCASE', token)?.deployer || null } catch { return null }
  }

  /** Check a catch without keeping it. Throws a plain reason when it does not hold up. `read` is the chain, for tests. */
  async function verify(token, tx, read = rpc) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(tx)) throw new Error('That is not a transaction. It starts with 0x and has 64 letters and numbers after it.')
    const place = getAddress(token)
    const visits = scouts.ofToken(place)
    const passed = visits.find((v) => v.go)
    if (!passed) throw new Error('Qali never passed this place, so there is nothing it missed here.')
    const last = visits[visits.length - 1]
    if (!last.go) throw new Error('Qali already turned back from this place on its last visit.')
    if (db.get('SELECT 1 FROM catches WHERE tx = ? COLLATE NOCASE', tx)) throw new Error('Someone already showed Qali this transaction.')
    const [receipt, ponsRow] = [await read(['eth_getTransactionReceipt', [tx]]), db.get('SELECT creator_src FROM tokens WHERE address = ? COLLATE NOCASE', place)]
    if (!receipt) throw new Error('Qali could not find that transaction on Robinhood Chain.')
    const maker = makerOf(place)
    const kind = prove(receipt, { token: place, maker, pons: ponsRow?.creator_src === 'pons' || !!passed.facts?.pons })
    if (!kind) throw new Error('Qali read that transaction and it does not show the builder selling, the code being swapped or new tokens printed here.')
    const blk = await read(['eth_getBlockByNumber', [receipt.blockNumber, false]])
    const txAt = blk?.timestamp ? Number(BigInt(blk.timestamp)) : null
    if (!txAt) throw new Error('Qali could not read when that transaction happened. Try again in a minute.')
    if (txAt <= passed.at) throw new Error('That happened before Qali passed this place, so its checks already had the chance to see it.')
    if (db.get('SELECT 1 FROM catches WHERE token = ? COLLATE NOCASE AND kind = ?', place, kind)) throw new Error('Someone already caught this here first.')
    return { token: place, kind, tx: tx.toLowerCase(), txAt, maker, passed }
  }

  /**
   * An explorer shows Qali a transaction. If it holds up, Qali goes back with an honest postcard and the catch is kept.
   * Returns the new postcard.
   */
  async function report(userId, token, tx, read = rpc) {
    const c = await verify(token, tx, read)
    const name = db.get('SELECT name FROM wanderers WHERE user_id = ?', userId)?.name || null
    const r = db.get('INSERT INTO catches (user_id, token, kind, tx, tx_at, maker, at) VALUES (?,?,?,?,?,?,?) RETURNING id', userId, c.token, c.kind, c.tx, c.txAt, c.maker, now())
    const f = await scouts.read(c.token)
    f.milestone = { key: 'caught', kind: c.kind, tx: c.tx, by: name, since: c.passed.at }
    const s = await scouts.keepAs(f, 'return', c.passed.src ?? null)
    db.run('UPDATE catches SET scout_id = ? WHERE id = ?', s.id, r.id)
    // Qali told everyone with this return, so a later milestone run does not send a second "turned back" postcard.
    for (const k of ['turned', 'caught']) db.run('INSERT OR IGNORE INTO marks (token, key, at, scout_id) VALUES (?,?,?,?)', c.token, k, now(), s.id)
    return s
  }

  /** What explorers proved about a place, and how many other places by the same maker were caught. Read on every visit. */
  function about(token, maker) {
    const here = db.all('SELECT kind FROM catches WHERE token = ? COLLATE NOCASE', token).map((r) => r.kind)
    const elsewhere = maker ? db.get('SELECT COUNT(DISTINCT token) AS n FROM catches WHERE maker = ? COLLATE NOCASE AND token != ? COLLATE NOCASE', maker, token).n : 0
    return { caught: here, makerCaught: elsewhere }
  }

  /** How many catches each explorer has, for the Passport and the explorers list. */
  const count = (userId) => db.get('SELECT COUNT(*) AS n FROM catches WHERE user_id = ?', userId).n
  const counts = () => new Map(db.all('SELECT user_id, COUNT(*) AS n FROM catches GROUP BY user_id').map((r) => [r.user_id, r.n]))

  /** The catches at one place, with the Qali name of who caught each. */
  const at = (token) => db.all('SELECT c.kind, c.tx, c.at, w.name FROM catches c LEFT JOIN wanderers w ON w.user_id = c.user_id WHERE c.token = ? COLLATE NOCASE ORDER BY c.at ASC', token)

  return { verify, report, about, at, count, counts, makerOf }
}
