import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSale } from '../src/selltest.js'
import { check } from '../src/gate.js'

const hex = (n) => '0x' + BigInt(n).toString(16).padStart(64, '0')
const ok = (ret = '0x') => ({ status: '0x1', returnData: ret })
const fail = { status: '0x0', returnData: '0x' }
const steps = (got, before, after, sale = ok(hex(1))) => [ok(hex(0)), ok(hex(1)), ok(hex(got)), ok(hex(before)), sale, ok(hex(after))]

test('a sale that reaches the market in full has no tax', () => {
  assert.deepEqual(readSale(steps(1000, 5000, 6000), 1000n), { tested: true, blocked: false, walletTax: 0, sellTax: 0 })
})

test('a sale that is refused is blocked', () => {
  assert.equal(readSale(steps(1000, 5000, 5000, fail), 1000n).blocked, true)
})

test('tokens kept on the way to the market are a sell tax', () => {
  assert.equal(readSale(steps(1000, 5000, 5750), 1000n).sellTax, 25)
})

test('a holder who cannot move tokens at all proves nothing', () => {
  assert.deepEqual(readSale([ok(hex(0)), fail, ok(hex(0)), ok(hex(0)), fail, ok(hex(0))], 1000n), { tested: false })
})

const clean = { top10: 20, devSold: false, dev: 1, fromDevShare: 1, devLaunches: 1, devRugRate: 0, livePowers: [], holders: 300 }
test('the gate turns back a blocked sale or a big tax, and never an untested one', () => {
  assert.equal(check(clean).go, true)
  assert.equal(check({ ...clean, sellBlocked: false, sellTax: 3 }).go, true)
  assert.equal(check({ ...clean, sellBlocked: true }).go, false)
  assert.deepEqual(check({ ...clean, sellBlocked: false, sellTax: 25 }).reasons, ['Qali tried selling and the token kept 25% of it.'])
})
