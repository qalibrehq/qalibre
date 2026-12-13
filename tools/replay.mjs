// Re-reads checked receipts from Robinhood Chain from scratch and compares them with what was saved:
// the creator's balance, the burn address, the pool price and the supply, at both the call's block and
// the check's block, and the verdict those give. Any difference is printed. Run: node tools/replay.mjs [count]
import { open } from '../src/db.js'
import { snapshot, stateAt } from '../src/chain.js'
import { judge } from '../src/verdict.js'

const db = open(process.env.DB_PATH || './data/qalibre.sqlite')
const n = Number(process.argv[2] || 25)
const rows = db.all("SELECT * FROM watches WHERE status = 'done' ORDER BY id DESC LIMIT ?", n)
let bad = 0
for (const w of rows) {
  const poolBlock = w.pool ? db.get('SELECT block FROM pools WHERE id = ?', w.pool)?.block ?? 0 : 0
  const cur = await snapshot(w.token, w.creator, w.pool)
  const s0 = await stateAt(w.token, w.creator, w.pool, poolBlock, w.lock_block, cur)
  const s1 = await stateAt(w.token, w.creator, w.pool, poolBlock, w.check_block, cur)
  const diffs = []
  const cmp = (name, saved, fresh) => { if (String(saved ?? '') !== String(fresh ?? '')) diffs.push(`${name}: saved ${saved} / chain ${fresh}`) }
  cmp('supply', w.supply, s0.supply)
  cmp('dev at call', w.dev0, s0.dev); cmp('dev at check', w.dev1, s1.dev)
  cmp('burned at call', w.dead0, s0.dead); cmp('burned at check', w.dead1, s1.dead)
  cmp('price at call', w.sqrt0, s0.sqrt); cmp('price at check', w.sqrt1, s1.sqrt)
  const again = judge({ ...w, supply: s0.supply, dev0: s0.dev, dev1: s1.dev, dead0: s0.dead, dead1: s1.dead, sqrt0: s0.sqrt, sqrt1: s1.sqrt }).verdict
  cmp('verdict', w.verdict, again)
  if (diffs.length) bad++
  console.log(`#${w.id} $${w.symbol} ${w.kind}: ${diffs.length ? 'DIFFERS\n  ' + diffs.join('\n  ') : 'matches the chain'}`)
}
console.log(`\n${rows.length - bad} of ${rows.length} receipts match a fresh read of the chain.`)
process.exit(bad ? 1 : 0)
