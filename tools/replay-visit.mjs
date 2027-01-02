// Plays one recorded visit back offline (see tools/record.mjs), under one kind of trouble, in a process of its own so
// no rate-limit rest or cache leaks between runs. Prints the verdict as JSON. Used by test/replay.test.js.
//   clean       every answer as recorded
//   laneDown    the paid RPC is down: it answers 503 to everything
//   publicBusy  the public RPC turns away the first try of every third request with 429
//   sample      the holder read is forced onto a sample (QALI_MAX_EXACT=1)
//   publicDown  the public RPC is down: 503 to everything (the paid one still works)
//   allDown     both are down
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const [file, mode] = process.argv.slice(2)
delete process.env.TURSO_AUTH_TOKEN; delete process.env.TURSO_DATABASE_URL; process.env.DB_PATH = ':memory:'
const LANE = 'https://lane.test/v2/replay'
process.env.ARCHIVE_RPC_URL = LANE
process.env.QALI_MAX_EXACT = mode === 'sample' ? '1' : ''
const rec = JSON.parse(gunzipSync(readFileSync(file)))
const key = (m, p) => m + ' ' + JSON.stringify(p)
const real = globalThis.setTimeout
globalThis.setTimeout = (fn, _ms, ...a) => real(fn, 0, ...a) // every wait and backoff happens at once
const misses = new Set(), seen = { lane: 0, public: 0 }, byMethod = {}, started = Date.now()
let requests = 0
let n = 0
const hex = (n) => '0x' + n.toString(16)
// The public RPC answers any range. Where the recording only holds the paid RPC's "too wide" refusal, the answer is
// put together from the halves the paid RPC was asked for instead, the same split logs() makes.
// When the paid RPC stopped early (the token had more transfers than holders.js reads, so it went to a sample), some
// halves were never asked for. The public RPC would have sent them all and the read would stop the same way, so the
// pieces there are stand in, as long as they already hold more than that limit.
const pieces = (f) => {
  const r = rec.calls[key('eth_getLogs', [f])]
  if (r && r.status === 200 && !r.body.error) return { logs: r.body.result, complete: true }
  const from = Number(f.fromBlock), to = Number(f.toBlock)
  if (!r || to <= from) return { logs: [], complete: false }
  const mid = Math.floor((from + to) / 2), a = pieces({ ...f, toBlock: hex(mid) }), b = pieces({ ...f, fromBlock: hex(mid + 1) })
  return { logs: a.logs.concat(b.logs), complete: a.complete && b.complete }
}
const whole = (f) => { const p = pieces(f); return p.complete || p.logs.length > MAX_TRANSFERS ? p.logs : null }
const answer = (b, onLane) => {
  let r = b.method === 'eth_blockNumber' ? { status: 200, body: { jsonrpc: '2.0', result: rec.head } } : rec.calls[key(b.method, b.params)]
  if (!onLane && b.method === 'eth_getLogs' && (r?.status === 400 || r?.body?.error)) { const got = whole(b.params[0]); r = got && { status: 200, body: { jsonrpc: '2.0', result: got } } }
  if (!r) misses.add(key(b.method, b.params).slice(0, 400))
  return r || { status: 200, body: { jsonrpc: '2.0', error: { code: -32000, message: 'not in the recording' } } }
}
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
globalThis.fetch = async (url, init = {}) => {
  url = String(url)
  const onLane = url === LANE
  seen[onLane ? 'lane' : 'public']++
  // QALI_LATENCY=ms gives every request a network delay, to see how long a visit takes for real.
  if (process.env.QALI_LATENCY) await new Promise((r) => real(r, Number(process.env.QALI_LATENCY)))
  { const m = JSON.parse(init.body); for (const b of Array.isArray(m) ? m : [m]) byMethod[b.method] = (byMethod[b.method] || 0) + 1; requests++ }
  if (onLane && (mode === 'laneDown' || mode === 'allDown')) return json(503, { error: 'down' })
  if (!onLane && (mode === 'publicDown' || mode === 'allDown')) return json(503, { error: 'down' })
  if (!onLane && mode === 'publicBusy' && ++n % 3 === 0) return json(429, { error: 'busy' })
  const sent = JSON.parse(init.body)
  if (!Array.isArray(sent)) { const r = answer(sent, onLane); return json(r.status, { ...r.body, id: sent.id }) }
  return json(200, sent.map((b) => ({ ...answer(b, onLane).body, id: b.id })))
}
const { MAX_TRANSFERS } = await import('../src/holders.js')
const { open } = await import('../src/db.js')
const { scouts } = await import('../src/scout.js')
const { check } = await import('../src/gate.js')
const { factLines } = await import('../src/wander-site.js')
let out
try {
  const sc = scouts(open(':memory:'))
  const f = await sc.read(rec.token)
  const c = check(f)
  out = { go: c.go, failed: c.failed, held: sc.unfinished(f, c), unread: f.unread, lines: factLines({ facts: f, reasons: c.reasons, flags: c.flags }).map(([t]) => t) }
} catch (e) { out = { error: e.message } }
process.stdout.write('\nREPLAY ' + JSON.stringify({ ...out, misses: [...misses], seen, requests, byMethod, secs: (Date.now() - started) / 1000, expected: rec.verdicts }) + '\n')
process.exit(0)
