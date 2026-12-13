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
  assert.equal(kindOf('$X sending tonight').kind, 'up')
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
