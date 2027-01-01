import { test } from 'node:test'
import assert from 'node:assert/strict'
import { positions, byOwner } from '../src/liquidity.js'
import { check } from '../src/gate.js'

const w = (n) => BigInt.asUintN(256, BigInt(n)).toString(16).padStart(64, '0')
const ev = (sender, delta, salt, tx = '0x1') => ({ transactionHash: tx, topics: ['0x', '0x', '0x' + sender.slice(2).padStart(64, '0')], data: '0x' + w(-100) + w(100) + w(delta) + w(salt) })
const A = '0x00000000000000000000000000000000000000aa', B = '0x00000000000000000000000000000000000000bb'

test('positions add up, remember their peak and what was taken out', () => {
  const [p] = positions([ev(A, 1000, 1), ev(A, 500, 1), ev(A, -300, 1, '0xout')])
  assert.equal(p.liquidity, 1200n); assert.equal(p.peak, 1500n); assert.equal(p.removed, 300n); assert.equal(p.lastOut, '0xout')
})

test('each range and salt is its own position, summed per owner', () => {
  const list = positions([ev(A, 1000, 1), ev(A, 3000, 2), ev(B, 500, 3)])
  const o = byOwner(list, (p) => (p.salt.endsWith('3') ? 'bob' : 'ann'))
  assert.equal(o.get('ann').open, 4000n); assert.equal(o.get('bob').open, 500n)
})

const clean = { top10: 20, devSold: false, dev: 1, fromDevShare: 1, devLaunches: 1, devRugRate: 0, livePowers: [], holders: 300 }
test('the gate turns back a pullable market and a builder who took liquidity out', () => {
  assert.equal(check({ ...clean, liqWallet: 0, liqInContracts: 100 }).go, true)
  assert.equal(check({ ...clean, liqWallet: 30 }).go, true)
  assert.deepEqual(check({ ...clean, liqWallet: 99.9 }).reasons, ['One wallet can pull 99.9% of the money out of its market.'])
  assert.equal(check({ ...clean, liqWallet: 60, liqWalletIsBuilder: true }).reasons[0], 'The builder can pull 60% of the money out of its market.')
  assert.equal(check({ ...clean, liqWallet: 0, liqBuilderPulled: 80 }).go, false)
})
