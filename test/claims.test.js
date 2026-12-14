import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tokenRef, kindOf, horizon } from '../src/claims.js'
import { judge, priceChange } from '../src/verdict.js'

test('finds the token', () => {
  assert.deepEqual(tokenRef('$MOONCAT to the moon'), { symbol: 'MOONCAT' })
  assert.deepEqual(tokenRef('buy 0x3c9A7e52B1d0F4a86E2c5b7D9f13a0E6C8b4D21f now'), { address: '0x3c9A7e52B1d0F4a86E2c5b7D9f13a0E6C8b4D21f' })
  assert.equal(tokenRef('no token here, $5 coffee'), null)
})

test('reads the kind of promise', () => {
  assert.equal(kindOf('$X dev will never sell').kind, 'dev')
  assert.equal(kindOf("team won't dump $X").kind, 'dev')
  assert.equal(kindOf('burning 5M $X this Friday').kind, 'burn')
  assert.deepEqual(kindOf('$X 100x from here'), { kind: 'target', target: 100 })
  assert.equal(kindOf('$X sending it tonight').kind, 'up')
  assert.equal(kindOf('$X has a nice logo').kind, 'none')
})

test('knows when to come back', () => {
  const now = Date.UTC(2026, 11, 13, 12, 0) / 1000 // Sunday
  assert.equal(horizon('$X in 3 days', now), 3 * 86400)
  assert.equal(horizon('$X in 2 minutes', now), 120)
  assert.equal(horizon('$X', now), 86400)
  assert.equal(horizon('burn on friday', now), Date.UTC(2026, 11, 18, 23, 59) / 1000 - now)
})

test('price change follows the pool', () => {
  // sqrt halves -> twice the ETH per token... sqrt is TOKEN per ETH, so price x4
  assert.equal(Math.round(priceChange('2000', '1000') * 100), 300)
  assert.equal(priceChange('0', '1000'), null)
  // token as currency0: price moves with the square of the sqrt ratio, the other way round
  assert.equal(Math.round(priceChange('1000', '2000', true) * 100), 300)
})

test('verdicts come only from the chain', () => {
  const base = { creator: '0xabc', supply: '1000000', dead0: '0', dead1: '0', sqrt0: '1000', sqrt1: '1000' }
  assert.equal(judge({ ...base, kind: 'dev', dev0: '100000', dev1: '38000' }).verdict, 'broke')
  assert.equal(judge({ ...base, kind: 'dev', dev0: '100000', dev1: '100000' }).verdict, 'held')
  assert.equal(judge({ ...base, kind: 'dev', dev0: '0', dev1: '0' }).verdict, 'recorded')
  assert.equal(judge({ ...base, kind: 'burn', dev0: '0', dev1: '0', dead1: '5000' }).verdict, 'held')
  assert.equal(judge({ ...base, kind: 'target', target: 2, dev0: '0', dev1: '0', sqrt1: '500' }).verdict, 'held')
  assert.equal(judge({ ...base, kind: 'up', dev0: '0', dev1: '0', sqrt1: '2000' }).verdict, 'broke')
})

import { signal } from '../src/api.js'
test('api signal: a broken promise or a copy means caution, held promises mean clean', () => {
  assert.equal(signal({ held: 2, broke: 1 }, false), 'caution')
  assert.equal(signal({ held: 0, broke: 0 }, true), 'caution')
  assert.equal(signal({ held: 3, broke: 0 }, false), 'clean')
  assert.equal(signal({ held: 0, broke: 0 }, false), 'unknown')
})

test('only promises about the future are judged; past results, lists and leverage are not', () => {
  // Real shapes of posts seen on Robinhood Chain.
  assert.equal(kindOf('I called $ANSEM - it ran 4147x').kind, 'none')
  assert.equal(kindOf('$PONS did 2310x, people are retiring from meme coins').kind, 'none')
  assert.equal(kindOf('$CATE was a 1845x $PONS was a 2023x $CASHCAT was a 2756x').kind, 'none')
  assert.equal(kindOf('3,794,563 $LTNS have just been burned forever').kind, 'none')
  assert.equal(kindOf("Today's burn on $CORBEL: 1,049,509 burned").kind, 'none')
  assert.equal(kindOf('$PONS/USDT LONG setup, leverage 10x-20x, entry 0.1033').kind, 'none')
  assert.equal(kindOf('Top trending: $INSULA $NOVA $MI $ANT all pumping').kind, 'none')
  // Still promises.
  assert.equal(kindOf('$LTNS burned 3.7M, next open-market burn on Friday').kind, 'burn')
  assert.deepEqual(kindOf('$WOJAK 10x from here, easy'), { kind: 'target', target: 10 })
  assert.deepEqual(kindOf('$X ran 5x already, 20x by Friday'), { kind: 'target', target: 20 })
  assert.equal(kindOf('$X dev will never sell').kind, 'dev')
  assert.equal(kindOf('$TORII burns: creator fees burned by our bot every 6h').kind, 'none')
  assert.equal(kindOf('$HOOK burn confirmed. 19,868,090 tokens sent to 0xdEaD').kind, 'none')
  assert.equal(kindOf('Update on $PONS: volume $21M, $12.5K added to buyback and burn').kind, 'none')
  assert.equal(kindOf('$D11: walk inside a meme. Vlad is behind the counter on the Moon').kind, 'none')
  assert.equal(kindOf('$X is going up from here').kind, 'up')
})

test('questions, status lines and comparisons are not promises', () => {
  assert.equal(kindOf('What $IF the communities who build in the red are going to send it?').kind, 'none')
  assert.equal(kindOf('$12.5K added to buyback and burn vault. Over $200K ready to be deployed for buyback and burns').kind, 'none')
  assert.equal(kindOf('It needs to 25x to catch $PONS and 10x to catch $STONK. Market will catch up').kind, 'none')
  assert.equal(kindOf('Burning 10% of $X supply tonight').kind, 'burn')
  assert.deepEqual(kindOf('$X will 5x by Friday'), { kind: 'target', target: 5 })
})

// ---- AI reads, rules check ----
import { readCall, checkReading } from '../src/claims.js'
const fake = (j) => async () => ({ json: async () => ({ result: { response: JSON.stringify(j) } }) })
const withAI = async (fn) => { process.env.CF_ACCOUNT_ID = 'a'; process.env.CF_AI_TOKEN = 'b'; try { await fn() } finally { delete process.env.CF_ACCOUNT_ID; delete process.env.CF_AI_TOKEN } }

test('AI catches a messy promise the rules miss', () => withAI(async () => {
  const post = '$GLOW gm fam, no cap we torching 5% of supply b4 friday 🔥 burn incoming'
  const k = await readCall(post, fake({ kind: 'burn', x: null, quote: 'burn incoming' }))
  assert.equal(k.kind, 'burn'); assert.equal(k.by, 'ai'); assert.equal(k.quote, 'burn incoming')
}))

test('AI quote must be real words from the post', () => {
  assert.equal(checkReading('$X dev never selling', { kind: 'dev', quote: 'team will hold forever' }), null)
  assert.equal(checkReading('$X going 10x by friday', { kind: 'target', x: 50, quote: 'going 10x by friday' }), null)
  assert.equal(checkReading('$X could 10x soon', { kind: 'target', x: 10, quote: 'could 10x soon' }), null)
  assert.equal(checkReading('$X we burned 1M', { kind: 'burn', quote: 'we burned 1M' }), null)
  assert.deepEqual(checkReading('$X going 10x by friday', { kind: 'target', x: 10, quote: 'going 10x by friday' }), { kind: 'target', target: 10, quote: 'going 10x by friday' })
})

test('AI and rules disagree: no verdict', () => withAI(async () => {
  const k = await readCall('$X dev will never sell', fake({ kind: 'up', quote: 'dev will never sell' }))
  assert.equal(k.kind, 'none')
  const k2 = await readCall('$X dev will never sell', fake({ kind: 'none', quote: '' }))
  assert.equal(k2.kind, 'none')
}))

test('AI off or broken: the rules still work', async () => {
  assert.equal((await readCall('$X dev will never sell')).kind, 'dev')
  await withAI(async () => { assert.equal((await readCall('$X dev will never sell', async () => { throw new Error('down') })).kind, 'dev') })
})

test('hard rules win over AI for leverage and lists', () => withAI(async () => {
  const k = await readCall('$X long setup 20x leverage, entry 0.4', fake({ kind: 'target', x: 20, quote: '20x leverage' }))
  assert.equal(k.kind, 'none')
}))

test('by the weekend means end of Sunday', () => {
  const now = Date.UTC(2026, 11, 14, 12, 0) / 1000 // Monday
  assert.equal(horizon('$X 5x by the weekend', now), Date.UTC(2026, 11, 20, 23, 59) / 1000 - now)
})
