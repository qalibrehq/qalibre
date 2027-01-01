import { test } from 'node:test'
import assert from 'node:assert/strict'
import { budget, LIFETIME_CU, DAILY_CU } from '../src/funding.js'
import { check } from '../src/gate.js'

const fakeDb = () => { const m = new Map(); return { meta: (k, v) => (v === undefined ? m.get(k) : m.set(k, v)) } }

test('the archive budget stops at the daily cap and starts again the next day', () => {
  let t = Date.parse('2027-01-01T10:00:00Z')
  const b = budget(fakeDb(), () => t)
  assert.equal(b.spend(DAILY_CU - 100), true)
  assert.equal(b.spend(200), false)
  t += 86_400_000
  assert.equal(b.spend(200), true)
})

test('the archive budget never passes the lifetime cap', () => {
  const db = fakeDb(); db.meta('archive_cu_total', String(LIFETIME_CU - 10))
  assert.equal(budget(db).spend(25), false)
})

const clean = { top10: 20, devSold: false, dev: 1, fromDevShare: 1, devLaunches: 1, devRugRate: 0, livePowers: [], holders: 300 }
test('a funder that launches and sells turns it back; an unread or clean funder does not', () => {
  assert.equal(check({ ...clean }).go, true)
  assert.equal(check({ ...clean, funder: '0x1', funderLaunches: 0 }).go, true)
  assert.equal(check({ ...clean, funder: '0x1', funderLaunches: 8, funderRugRate: 0.9 }).go, false)
  assert.equal(check({ ...clean, funder: '0x1', funderLaunches: 8, funderRugRate: 0.2 }).go, true)
})

test('a smart wallet (EIP-7702 pointer) is a person, not a contract', async () => {
  const { isContract } = await import('../src/chain.js')
  assert.equal(isContract('0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b'), false)
  assert.equal(isContract('0x'), false)
  assert.equal(isContract(null), false)
  assert.equal(isContract('0x6080604052'), true)
})

test('the postcard says only what Qali knows about the funder', async () => {
  const { factLines } = await import('../src/wander-site.js')
  const lines = (f) => factLines({ facts: { ...clean, creator: '0x2', ...f }, reasons: [], flags: [] }).map(([t]) => t)
  assert.ok(lines({ funder: '0x1', funderIsContract: true, funderVia: 'Across' }).includes("The builder's wallet was first paid through the Across bridge"))
  assert.ok(lines({ funder: '0x1', funderIsContract: true }).includes("The builder's wallet was first paid by a contract, not a person"))
  assert.ok(lines({ funder: '0x1', funderLaunches: 0 }).includes("The wallet that paid for the builder's wallet has launched no token Qali has seen"))
  assert.ok(lines({ funder: '0x1', funderLaunches: 12, funderRugRate: 0.9 }).includes("The wallet that paid for the builder's wallet has launched 12 tokens Qali has seen"))
})

test('the paid lane stops before the daily cap, leaving room for the funding trail', async () => {
  const { paidLane, RESERVE_CU } = await import('../src/funding.js')
  const saved = process.env.ARCHIVE_RPC_URL; process.env.ARCHIVE_RPC_URL = 'https://example.invalid'
  try {
    const db = fakeDb(), lane = paidLane(db)
    assert.equal(lane.spend(DAILY_CU - RESERVE_CU - 100), true)
    assert.equal(lane.spend(200), false)
    assert.equal(budget(db).spend(200), true) // the funding trail still gets its reads
  } finally { if (saved === undefined) delete process.env.ARCHIVE_RPC_URL; else process.env.ARCHIVE_RPC_URL = saved }
})

test('reads inside a lane go to the paid RPC and are charged; outside they are not', async () => {
  const { rpc, onLane } = await import('../src/chain.js')
  const seen = [], real = globalThis.fetch
  globalThis.fetch = async (url, o) => { seen.push(String(url)); const b = JSON.parse(o.body); return new Response(JSON.stringify({ jsonrpc: '2.0', id: b.id, result: '0x1' })) }
  try {
    let spent = 0
    const lane = { url: 'https://paid.example', spend: (cu) => { spent += cu; return true } }
    await onLane(lane, () => rpc(['eth_call', [{}, 'latest']]))
    await rpc(['eth_call', [{}, 'latest']])
    assert.equal(seen[0], 'https://paid.example')
    assert.notEqual(seen[1], 'https://paid.example')
    assert.equal(spent, 26)
  } finally { globalThis.fetch = real }
})
