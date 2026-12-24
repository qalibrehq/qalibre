import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../src/gate.js'
import { format } from '../src/visit.js'

const good = { top10: 30, devSold: false, dev: 3, fromDevShare: 2, devLaunches: 1, devRugRate: 0, livePowers: [], holders: 140, buyers: 120, ageHours: 5, launchBlockShare: 4, flippers: 0 }

test('a healthy Pons token passes every check', () => {
  const c = check(good)
  assert.equal(c.go, true)
  assert.deepEqual(c.reasons, [])
  assert.equal(format(good), 'golden')
})

test('each failed check turns Qali back with its own plain reason', () => {
  const cases = [
    [{ top10: 72 }, 'crowd', 'A handful of wallets own most of it.'],
    [{ devSold: true }, 'sold', 'The builder has already sold.'],
    [{ dev: 6, fromDevShare: 11 }, 'hidden', 'The builder and the wallets it sent tokens to hold too much.'],
    [{ devLaunches: 7, devRugRate: 0.9 }, 'record', 'The builder keeps launching tokens and selling them.'],
    [{ livePowers: [{ key: 'mint', label: 'Can create new tokens' }] }, 'powers', 'Someone can still create new tokens.'],
    [{ devLaunches: 238, devRugRate: 0 }, 'record', 'The builder has launched 238 tokens from this wallet.'],
  ]
  for (const [patch, key, reason] of cases) {
    const c = check({ ...good, ...patch })
    assert.equal(c.go, false, key)
    assert.deepEqual(c.failed, [key])
    assert.deepEqual(c.reasons, [reason])
  }
})

test('missing facts never let a place through', () => {
  for (const k of ['top10', 'devSold', 'dev', 'fromDevShare', 'devLaunches', 'devRugRate', 'livePowers']) {
    const f = { ...good }
    delete f[k]
    assert.equal(check(f).go, false, k)
  }
  assert.equal(check({}).go, false)
  assert.equal(check().go, false)
})

test('first-second buying and bots are flagged but never turn Qali back on their own', () => {
  const c = check({ ...good, launchBlockShare: 55, flippers: 9 })
  assert.equal(c.go, true)
  assert.equal(c.flags.length, 2)
})

test('a failed check makes a turned-back postcard', () => {
  assert.equal(format({ ...good, devSold: true }), 'turnedback')
  assert.equal(format({ ...good, devLaunches: 6, devRugRate: 0.9 }), 'wanted')
})

test('planTrip makes no trip key for a place that fails', async () => {
  const { planTrip } = await import('../src/trip.js')
  // No client and no owner: if planTrip tried to grant a permission it would throw.
  const r = await planTrip(null, null, { ...good, devSold: true }, {})
  assert.equal(r.go, false)
  assert.equal(r.permission, undefined)
  assert.deepEqual(r.reasons, ['The builder has already sold.'])
})
