import { test } from 'node:test'
import assert from 'node:assert/strict'
import { open } from '../src/db.js'
import { catches, prove } from '../src/catches.js'
import { check, checkPlace } from '../src/gate.js'

const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const UPGRADED = '0xbc7cd75a20ee27fd9adebab32041f755214dbc6bffa90cc0225b39da2e5c2d3b'
const PM = '0x8366a39CC670B4001A1121B8F6A443A643e40951'
const TOKEN = '0x1111111111111111111111111111111111111111'
const DEV = '0x2222222222222222222222222222222222222222'
const BUYER = '0x3333333333333333333333333333333333333333'
const ZERO = '0x0000000000000000000000000000000000000000'
const pad = (a) => '0x' + a.slice(2).toLowerCase().padStart(64, '0')
const move = (from, to, v = 1000n) => ({ address: TOKEN, topics: [TRANSFER, pad(from), pad(to)], data: '0x' + v.toString(16) })
const ok = (logs, block = '0x10') => ({ status: '0x1', blockNumber: block, logs })
const now = () => Math.floor(Date.now() / 1000)

test('a transaction proves only what the chain shows', () => {
  const place = { token: TOKEN, maker: DEV, pons: true }
  assert.equal(prove(ok([move(DEV, PM)]), place), 'sold')
  assert.equal(prove(ok([move(DEV, BUYER)]), place), null) // a gift is not a sell
  assert.equal(prove(ok([move(PM, DEV)]), place), null) // the builder buying is not a sell
  assert.equal(prove({ ...ok([move(DEV, PM)]), status: '0x0' }), null) // a failed transaction proves nothing
  assert.equal(prove(ok([move(ZERO, DEV)]), place), null) // Pons launches cannot print, so a mint log is not news
  assert.equal(prove(ok([move(ZERO, DEV)]), { ...place, pons: false }), 'printed')
  assert.equal(prove(ok([{ address: TOKEN, topics: [UPGRADED, pad(BUYER)], data: '0x' }]), { token: TOKEN }), 'swapped')
  assert.equal(prove(ok([{ ...move(DEV, PM), address: BUYER }]), place), null) // another token's logs do not count
})

test('a caught place and its maker are turned back from then on', () => {
  assert.match(check({ caught: ['sold'] }).reasons.join(' '), /explorer proved the builder sold/)
  assert.ok(check({ makerCaught: 1 }).failed.includes('caught'))
  assert.ok(checkPlace({ makerCaught: 2 }).failed.includes('caught'))
  assert.ok(!check({}).failed.includes('caught')) // no catch is not a failed read
})

function setup() {
  const db = open(':memory:')
  db.run('CREATE TABLE wanderers (user_id INTEGER PRIMARY KEY, name TEXT)')
  db.run("INSERT INTO wanderers VALUES (7, 'Juno')")
  db.run('CREATE TABLE marks (token TEXT NOT NULL, key TEXT NOT NULL, at INTEGER NOT NULL, scout_id INTEGER, PRIMARY KEY (token, key))')
  db.run("INSERT INTO tokens (address, first_block, creator, creator_src) VALUES (?, 1, ?, 'pons')", TOKEN, DEV)
  db.run('CREATE TABLE scouts (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT, kind TEXT, at INTEGER, go INTEGER, facts TEXT, src TEXT)')
  const shape = (r) => r && { ...r, go: !!r.go, facts: JSON.parse(r.facts) }
  let ck
  const sc = {
    read: async (t) => ({ token: t, creator: DEV, ...ck.about(t, DEV) }),
    keepAs: async (f, kind) => shape(db.get('INSERT INTO scouts (token, kind, at, go, facts) VALUES (?,?,?,?,?) RETURNING *', f.token, kind, now(), check(f).failed.includes('caught') ? 0 : 1, JSON.stringify(f))),
    ofToken: (t) => db.all('SELECT * FROM scouts WHERE token = ? COLLATE NOCASE ORDER BY id', t).map(shape),
  }
  ck = catches(db, { scouts: sc })
  db.run("INSERT INTO scouts (token, kind, at, go, facts) VALUES (?, 'first', ?, 1, '{\"pons\":true}')", TOKEN, now() - 3600)
  const chain = (receipt, at = now()) => async ([m]) => (m === 'eth_getTransactionReceipt' ? receipt : { timestamp: '0x' + at.toString(16) })
  return { db, ck, chain }
}
const TX = '0x' + 'ab'.repeat(32)

test('a proven catch sends Qali back, credits the explorer and holds the maker to it', async () => {
  const { db, ck, chain } = setup()
  const s = await ck.report(7, TOKEN, TX, chain(ok([move(DEV, PM)])))
  assert.equal(s.go, false)
  assert.equal(s.facts.milestone.key, 'caught')
  assert.equal(s.facts.milestone.by, 'Juno')
  assert.equal(ck.count(7), 1)
  assert.ok(db.get("SELECT 1 FROM marks WHERE token = ? AND key = 'turned'", TOKEN))
  // The next launch from the same wallet is turned back by every Qali.
  assert.equal(ck.about('0x4444444444444444444444444444444444444444', DEV).makerCaught, 1)
  // The same transaction, or a place Qali already turned back from, does nothing more.
  await assert.rejects(ck.report(7, TOKEN, TX, chain(ok([move(DEV, PM)]))), /already turned back/)
})

test('no proof, wrong proof or old news does nothing', async () => {
  const { ck, chain } = setup()
  await assert.rejects(ck.report(7, TOKEN, '0x12', chain(null)), /not a transaction/)
  await assert.rejects(ck.report(7, TOKEN, TX, chain(null)), /could not find/)
  await assert.rejects(ck.report(7, TOKEN, TX, chain(ok([move(DEV, BUYER)]))), /does not show/)
  await assert.rejects(ck.report(7, TOKEN, TX, chain(ok([move(DEV, PM)]), now() - 7200)), /before Qali passed/)
  assert.equal(ck.count(7), 0)
})
