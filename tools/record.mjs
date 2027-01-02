// Records everything Qali reads from the chain while it visits real tokens, so test/replay.test.js can play the
// same visits back offline, with the paid RPC down, the public one refusing, or the holder read forced onto a sample.
// Usage: node --env-file-if-exists=.env tools/record.mjs <name>=<token> ...   (writes test/fixtures/<name>.json.gz)
// Only method, params and the chain's answer are stored: never a URL, so never an API key.
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
delete process.env.TURSO_AUTH_TOKEN; delete process.env.TURSO_DATABASE_URL; process.env.DB_PATH = ':memory:'
const key = (m, p) => m + ' ' + JSON.stringify(p)
const realFetch = globalThis.fetch
let calls = {}, head = null
globalThis.fetch = async (url, init = {}) => {
  if (!init.body || !String(url).startsWith('http')) return realFetch(url, init)
  const sent = JSON.parse(init.body), list = Array.isArray(sent) ? sent : [sent]
  // One chain tip per visit, so every mode of the replay asks the same questions.
  if (!Array.isArray(sent) && sent.method === 'eth_blockNumber' && head) return new Response(JSON.stringify({ jsonrpc: '2.0', id: sent.id, result: head }))
  const res = await realFetch(url, init)
  const text = await res.clone().text()
  let got; try { got = JSON.parse(text) } catch { return res }
  if (!Array.isArray(sent)) {
    if (sent.method === 'eth_blockNumber' && got.result) head = got.result
    // Keep a too-wide refusal (so the replay halves the same searches), never a rate limit or an outage.
    if (res.ok || res.status === 400) calls[key(sent.method, sent.params)] ??= { status: res.status, body: { ...got, id: undefined } }
  } else if (res.ok && Array.isArray(got)) {
    const byId = new Map(got.map((r) => [r.id, r]))
    for (const b of list) { const r = byId.get(b.id); if (r && !(r.error && !/revert/i.test(r.error.message || ''))) calls[key(b.method, b.params)] ??= { status: 200, body: { ...r, id: undefined } } }
  }
  return res
}
const { open } = await import('../src/db.js')
const { scouts } = await import('../src/scout.js')
const { check } = await import('../src/gate.js')
for (const arg of process.argv.slice(2)) {
  const [name, token] = arg.split('=')
  calls = {}; head = null
  const t0 = Date.now(), verdicts = {}
  // Both holder paths: exact, then forced onto a sample (QALI_MAX_EXACT=1), each in a fresh database.
  for (const mode of ['exact', 'sample']) {
    process.env.QALI_MAX_EXACT = mode === 'sample' ? '1' : ''
    const f = await scouts(open(':memory:')).read(token)
    verdicts[mode] = { go: check(f).go, failed: check(f).failed }
  }
  const out = gzipSync(JSON.stringify({ token, head, recorded: new Date().toISOString().slice(0, 10), verdicts, calls }))
  if (/alch_|\/v2\/[A-Za-z0-9_-]{16,}/.test(JSON.stringify(calls))) throw new Error('a key leaked into the recording')
  writeFileSync(`test/fixtures/${name}.json.gz`, out)
  console.log(name, JSON.stringify(verdicts), Object.keys(calls).length, 'answers', (out.length / 1e6).toFixed(1), 'MB', ((Date.now() - t0) / 1000) | 0, 's')
}
