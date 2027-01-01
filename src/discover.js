// Qali discovers new places that are not tokens: apps, NFT collections, games, vaults. Most real contracts announce
// themselves when they go live, by logging their first owner (OwnershipTransferred from zero) or that they were set up
// (Initialized). Qali reads those logs straight from the chain, so it needs no explorer and no list from anyone.
//
// Most new contracts are not new places. Robinhood Chain deploys dozens an hour, and nearly all are copies of code
// that already exists (clones, wallets, pools) or tokens, which the launch scout already visits. So a place is new
// code, seen for the first time. It is only visited once people use it: Qali waits, counts the transactions, and then
// runs the checks made for apps (gate.js, checkPlace).
import { keccak256, getAddress } from 'viem'
import { rpc, head, logs, isContract } from './chain.js'
import { inspect } from './inspect.js'

const now = () => Math.floor(Date.now() / 1000)
const OWNED = '0x8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0' // OwnershipTransferred(address,address)
const INIT = ['0xc7f505b2f371ae2175ee4913f4499e1f2633a7b5936321eed1cdaeb6115181d2', '0x7f26b83ff96e1f2b6a682f133852f6798a09c465da95921460cefb3847402498'] // Initialized(uint64), Initialized(uint8)
const ZERO = '0x' + '0'.repeat(64)
const IMPL_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076c3732ed3e7b6c2a0b6d4fe1e'
const SPAN = 29_000 // the public node allows 30,000 blocks per log query
const hex = (n) => '0x' + n.toString(16)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const word = (x) => (x && x.length === 66 && BigInt(x) !== 0n ? getAddress('0x' + x.slice(-40)) : null)
const iface = (id) => ['0x01ffc9a7' + id + '0'.repeat(56)]
const yes = (x) => !!x && x.length === 66 && BigInt(x) === 1n
/** Wait this long after a place appears before counting who uses it, and give up on it after this long. */
export const SETTLE = 6 * 3600, GIVE_UP = 3 * 86400
/** Transactions a place needs before Qali goes in (or copies of its code, for a named place). */
export const MIN_USES = 10

/** A string from an ABI-encoded return value, or null. */
function text(x) {
  try {
    if (!x || x.length < 130) return null
    const len = parseInt(x.slice(66, 130), 16)
    const s = Buffer.from(x.slice(130, 130 + len * 2), 'hex').toString('utf8').replace(/\0/g, '').trim()
    return s || null
  } catch { return null }
}

// Letters from other alphabets that look like Latin ones, and characters you cannot see. Fake tokens and fake apps
// use them to pass as something people trust (a "USDC" spelled with Greek and Cyrillic letters).
const LOOKS_LATIN = /[АВСЕНІЈКМОРЅТХУаеіјорсуѕхԌԜⲎϹΑΒΕΖΗΙΚΜΝΟΡΤΥΧϲο]/u
const STRANGE = /[Ꭰ-᏿᐀-ᙿꓐ-꓿​-‏⁠-⁤﻿]/u
const OTHER_GREEK_CYRILLIC = /[Ͱ-ϿЀ-ӿԀ-ԯⲀ-⳿]/gu
/** True when a name pretends to be written in Latin letters but is not. */
export function lookalike(name) {
  if (!name) return false
  if (STRANGE.test(name)) return true
  if (!LOOKS_LATIN.test(name)) return false
  // A name written properly in Greek or Cyrillic uses letters that do not look Latin too; a fake uses only lookalikes.
  const foreign = (name.match(OTHER_GREEK_CYRILLIC) || []).filter((c) => !LOOKS_LATIN.test(c))
  return foreign.length === 0
}

export function discovery(db) {
  db.run(`CREATE TABLE IF NOT EXISTS contracts (
    address  TEXT PRIMARY KEY COLLATE NOCASE,
    block    INTEGER NOT NULL,
    at       INTEGER NOT NULL,
    type     TEXT NOT NULL,
    name     TEXT,
    code     TEXT,
    deployer TEXT,
    status   TEXT NOT NULL,
    copies   INTEGER NOT NULL DEFAULT 0,
    uses     INTEGER,
    checked  INTEGER
  )`)
  db.run('CREATE INDEX IF NOT EXISTS contracts_status ON contracts (status, at)')
  db.run('CREATE INDEX IF NOT EXISTS contracts_deployer ON contracts (deployer, at)')
  db.run('CREATE TABLE IF NOT EXISTS codes (code TEXT PRIMARY KEY, address TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1)')
  // Tokens and copies: only kept so Qali does not look at them twice. They live in the local cache (db.js), and a
  // restart that wipes the cache costs nothing, because Qali only reads new blocks from then on.
  db.run('CREATE TABLE IF NOT EXISTS seen_contracts (address TEXT PRIMARY KEY COLLATE NOCASE, at INTEGER NOT NULL, kind TEXT NOT NULL)')
  db.run('CREATE INDEX IF NOT EXISTS seen_kind ON seen_contracts (kind, at)')
  // After a wipe, the fingerprints of real places come back from the places themselves, so copies still count as copies.
  if (!db.get('SELECT 1 FROM codes LIMIT 1')) {
    for (const r of db.all("SELECT code, address, copies FROM contracts WHERE code IS NOT NULL AND status IN ('new', 'visited', 'quiet')")) {
      db.run('INSERT OR IGNORE INTO codes (code, address, n) VALUES (?, ?, ?)', r.code, r.address, (r.copies || 0) + 1)
    }
  }
  // Once: tokens and copies written to Turso before this move are dropped from it, a few thousand at a time, so the
  // database a fresh start has to pull shrinks. They are rebuildable chain data; no postcard or account refers to them.
  if (!db.meta('contracts_slim_v1')) {
    const slim = () => {
      try {
        const r = db.run("DELETE FROM contracts WHERE rowid IN (SELECT rowid FROM contracts WHERE status IN ('token', 'copy') LIMIT 5000)")
        if (r.changes > 0) return setTimeout(slim, 5000)
        db.meta('contracts_slim_v1', 1)
      } catch (e) { console.log('contracts slim failed', e.message) }
    }
    setTimeout(slim, 60_000)
  }
  // Once: places turned back only because their maker shipped many contracts are looked at again under the fairer rule
  // (busy builders are a note now). Their old postcards leave the feeds, and the place goes back in the queue.
  if (!db.meta('spree_v2')) {
    try {
      const old = db.all(`SELECT id, token FROM scouts WHERE go = 0 AND src IS NULL AND json_extract(facts, '$.type') IS NOT NULL
        AND reasons LIKE '%new contracts this week%' AND reasons NOT LIKE '%","%'`)
      for (const r of old) {
        db.run("UPDATE scouts SET src = 'retry' WHERE id = ?", r.id)
        db.run("UPDATE contracts SET status = 'new', checked = NULL WHERE address = ? COLLATE NOCASE AND status = 'visited'", r.token)
      }
      db.meta('spree_v2', 1)
    } catch {}
  }

  const known = (a) => !!db.get('SELECT 1 FROM seen_contracts WHERE address = ? COLLATE NOCASE', a) || !!db.get('SELECT 1 FROM contracts WHERE address = ? COLLATE NOCASE', a) || !!db.get('SELECT 1 FROM tokens WHERE address = ? COLLATE NOCASE', a)
  // How many copies of a place's code went live. Counted in the cache; a place kept from before the move may carry its
  // own count, so the larger one wins.
  const copiesOf = (row) => Math.max(row?.copies || 0, row?.code ? (db.get('SELECT n FROM codes WHERE code = ?', row.code)?.n || 1) - 1 : 0)

  /** Look at contracts that just came to life and keep the new ones. */
  async function sniff(logs, top) {
    const first = new Map()
    for (const l of logs) { const a = getAddress(l.address); if (!first.has(a) && !known(a)) first.set(a, l) }
    const list = [...first.entries()]
    // The public node limits how fast it answers, so ask little: three cheap questions for every contract, which is
    // enough to tell tokens and copies apart, and the rest only for code Qali has never seen.
    const fresh = []
    for (let i = 0; i < list.length; i += 10) {
      const part = list.slice(i, i + 10)
      const res = await rpc(part.flatMap(([a]) => [
        ['eth_getCode', [a, 'latest']],
        ['eth_getStorageAt', [a, IMPL_SLOT, 'latest']],
        ['eth_call', [{ to: a, data: '0x313ce567' }, 'latest']], // decimals(): tokens have it, apps and NFTs do not
      ])).catch(() => null)
      if (!res) continue
      db.tx(() => {
        part.forEach(([a, l], k) => {
          const [code, impl, decimals] = res.slice(k * 3, k * 3 + 3)
          if (!isContract(code)) return
          const at = now() - Math.round((top - Number(BigInt(l.blockNumber))) / 10)
          const clone = code.match(/^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/i)
          // The same logic behind a different address is the same place: clones and proxies count as copies.
          const id = clone ? 'impl:' + clone[1].toLowerCase() : word(impl) ? 'impl:' + word(impl).toLowerCase() : keccak256(code)
          if (decimals && decimals.length === 66) return db.run("INSERT OR IGNORE INTO seen_contracts (address, at, kind) VALUES (?, ?, 'token')", a, at)
          const seen = db.get('SELECT address FROM codes WHERE code = ?', id)
          if (seen) {
            db.run('UPDATE codes SET n = n + 1 WHERE code = ?', id)
            return db.run("INSERT OR IGNORE INTO seen_contracts (address, at, kind) VALUES (?, ?, 'copy')", a, at)
          }
          db.run('INSERT INTO codes (code, address) VALUES (?, ?)', id, a)
          db.run("INSERT OR IGNORE INTO contracts (address, block, at, type, code, status) VALUES (?,?,?,'app',?,'new')", a, Number(BigInt(l.blockNumber)), at, id)
          fresh.push([a, l])
        })
      })
      await wait(200)
    }
    // New code: what kind of place it is, its name, and who deployed it.
    for (let i = 0; i < fresh.length; i += 6) {
      const part = fresh.slice(i, i + 6)
      const res = await rpc(part.flatMap(([a, l]) => [
        ['eth_call', [{ to: a, data: '0x06fdde03' }, 'latest']], // name()
        ['eth_call', [{ to: a, data: iface('80ac58cd')[0] }, 'latest']], // ERC-721
        ['eth_call', [{ to: a, data: iface('d9b67a26')[0] }, 'latest']], // ERC-1155
        ['eth_getTransactionByHash', [l.transactionHash]],
      ])).catch(() => null)
      if (!res) continue
      db.tx(() => part.forEach(([a], k) => {
        const [nm, s721, s1155, tx] = res.slice(k * 4, k * 4 + 4)
        db.run('UPDATE contracts SET type = ?, name = ?, deployer = ? WHERE address = ? COLLATE NOCASE', yes(s721) ? 'nft' : yes(s1155) ? 'multi' : 'app', text(nm), tx?.from ? getAddress(tx.from) : null, a)
      }))
      await wait(200)
    }
    return list.length
  }

  /** Read new blocks for contracts that came to life. A few windows per run, so a backlog clears in minutes. */
  async function index({ windows = 3 } = {}) {
    const top = await head()
    let from = Number(db.meta('disc_idx') ?? top - 58_000) + 1 // start about an hour and a half back
    let found = 0
    for (let i = 0; i < windows && from <= top; i++) {
      const to = Math.min(from + SPAN - 1, top)
      const [owned, init] = await rpc([
        ['eth_getLogs', [{ fromBlock: hex(from), toBlock: hex(to), topics: [OWNED, ZERO] }]],
        ['eth_getLogs', [{ fromBlock: hex(from), toBlock: hex(to), topics: [INIT] }]],
      ])
      if (!owned || !init) break
      found += await sniff([...owned, ...init], top)
      db.meta('disc_idx', to)
      from = to + 1
    }
    return found
  }

  /** How many transactions touched a place since it appeared: every transaction where it logged something. */
  async function uses(address, block) {
    const list = await logs({ address }, block, await head())
    return new Set(list.map((l) => l.transactionHash)).size
  }

  /** Who can replace the code: null when nobody can, 'group' for a contract such as a multisig, 'wallet' for one person. */
  async function swapper(code) {
    if (!code.live?.some((p) => p.key === 'upgrade')) return null
    const by = code.proxy?.admin || code.owner
    if (!by) return code.renounced === true ? null : code.proxy?.type === 'upgradeable' ? 'wallet' : null
    const [c, o] = await rpc([['eth_getCode', [by, 'latest']], ['eth_call', [{ to: by, data: '0x8da5cb5b' }, 'latest']]])
    if (!isContract(c)) return 'wallet'
    // A contract that only forwards for one owner (an upgrade admin) is that owner.
    const owner = word(o)
    if (owner) { const oc = await rpc(['eth_getCode', [owner, 'latest']]); return !isContract(oc) ? 'wallet' : 'group' }
    return 'group'
  }

  /** Read one place from the chain. Facts Qali could not read stay missing, and the checks count those as failed. */
  async function read(address, hint = null) {
    const a = getAddress(address)
    // `hint` is a place Qali was sent to but never indexed (an older collection): where it began and who made it.
    const row = db.get('SELECT * FROM contracts WHERE address = ? COLLATE NOCASE', a) || (hint && { copies: 0, name: null, ...hint })
    const code = await inspect(a).catch(() => null)
    const f = { token: a, type: row?.type || 'app', name: row?.name || null, symbol: null, deployer: row?.deployer || null, copies: copiesOf(row) }
    f.ageHours = row?.at ? Math.max(0, (now() - row.at) / 3600) : null
    f.uses = row ? await uses(a, row.block).catch(() => null) : null
    f.swap = code?.contract ? await swapper(code).catch(() => undefined) : undefined
    f.size = code?.size ?? null
    f.lookalike = lookalike(f.name)
    f.deployerNew = f.deployer ? db.get("SELECT COUNT(*) AS n FROM contracts WHERE deployer = ? COLLATE NOCASE AND status IN ('new', 'visited', 'quiet') AND at > ?", f.deployer, now() - 7 * 86400).n : null
    if (row && typeof f.uses === 'number') db.run('UPDATE contracts SET uses = ?, checked = ? WHERE address = ? COLLATE NOCASE', f.uses, now(), a)
    return f
  }

  const isPlace = (a) => !!db.get("SELECT 1 FROM contracts WHERE address = ? COLLATE NOCASE AND type != 'token'", a)

  /**
   * Places that settled: count who uses them. Busy ones are handed to `visit` (the scout writes the postcard);
   * ones nobody used in three days are let go.
   */
  async function settle(visit, { perRun = 6 } = {}) {
    const due = db.all(`SELECT address, block, code, copies, at FROM contracts WHERE status = 'new' AND at < ? AND (checked IS NULL OR checked < ?)
      ORDER BY at ASC LIMIT 500`, now() - SETTLE, now() - SETTLE)
      .map((c) => ({ ...c, copies: copiesOf(c) })).sort((x, y) => y.copies - x.copies || x.at - y.at).slice(0, perRun)
    let went = 0
    for (const c of due) {
      const n = await uses(c.address, c.block).catch(() => null)
      if (n === null) continue
      const row = db.get('SELECT at, name FROM contracts WHERE address = ? COLLATE NOCASE', c.address)
      if (n >= MIN_USES || (row.name && c.copies >= MIN_USES)) {
        db.run("UPDATE contracts SET status = 'visited', uses = ?, checked = ? WHERE address = ? COLLATE NOCASE", n, now(), c.address)
        await visit(c.address).catch((e) => console.log('place visit failed', c.address, e.message))
        went++
      } else db.run('UPDATE contracts SET status = ?, uses = ?, checked = ? WHERE address = ? COLLATE NOCASE', row.at < now() - GIVE_UP ? 'quiet' : 'new', n, now(), c.address)
    }
    return went
  }

  /** What Qali found today, by kind. */
  const today = () => {
    const day = now() - 86400
    const p = db.get(`SELECT COUNT(*) AS seen, SUM(status = 'copy') AS copies, SUM(status IN ('new', 'visited', 'quiet')) AS fresh
      FROM contracts WHERE type != 'token' AND at > ?`, day)
    const c = db.get("SELECT COUNT(*) AS n FROM seen_contracts WHERE kind = 'copy' AND at > ?", day).n
    return { seen: (p.seen || 0) + c, copies: (p.copies || 0) + c, fresh: p.fresh || 0 }
  }

  return { index, settle, read, isPlace, today, uses }
}
