import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classify, keyReason, keyLine } from '../src/keyholder.js'
import { check } from '../src/gate.js'

const w = (n) => '0x' + BigInt(n).toString(16).padStart(64, '0')
const A = '0x1111111111111111111111111111111111111111'
const owners = (n) => '0x' + w(32).slice(2) + w(n).slice(2) + Array.from({ length: n }, (_, i) => w(0x1000 + i).slice(2)).join('')

test('the key holder is read from what the contract answers', () => {
  assert.equal(classify(A, ['0x', null, null, null, null, null]).kind, 'wallet')
  assert.equal(classify(A, ['0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b', null, null, null, null, null]).kind, 'wallet')
  assert.deepEqual(classify(A, ['0x6080', w(3), owners(5), null, null, null]), { kind: 'safe', holder: A, threshold: 3, signers: 5 })
  assert.deepEqual(classify(A, ['0x6080', null, null, w(86400), null, null]), { kind: 'timelock', holder: A, delay: 86400 })
  assert.equal(classify(A, ['0x6080', null, null, null, null, w(0)]).next, null)
  assert.equal(classify(A, ['0x6080', null, null, null, null, '0x000000000000000000000000' + '22'.repeat(20)]).next, '0x2222222222222222222222222222222222222222')
  assert.equal(classify(A, ['0x6080', null, null, null, null, null]).kind, 'contract')
})

test('one wallet, a one-signer group and a short wait turn Qali back; a real multisig or a day-long timelock does not', () => {
  assert.match(keyReason({ kind: 'wallet', builder: true }), /builder's own wallet/)
  assert.match(keyReason({ kind: 'safe', threshold: 1, signers: 3 }), /one signer/)
  assert.match(keyReason({ kind: 'timelock', delay: 3600 }), /only 1 hour/)
  assert.equal(keyReason({ kind: 'safe', threshold: 3, signers: 5 }), null)
  assert.equal(keyReason({ kind: 'timelock', delay: 2 * 86400 }), null)
  assert.equal(keyReason(null), null)
  assert.match(keyReason(undefined), /could not see/)
  assert.deepEqual(keyLine({ kind: 'safe', threshold: 3, signers: 5 }), ['3 of 5 signers must agree to change its code', 'note'])
  assert.deepEqual(keyLine({ kind: 'timelock', delay: 86400 }), ['Changes to its code wait 1 day in a timelock', 'note'])
})

const base = { top10: 20, devSold: false, dev: 1, fromDevShare: 1, devLaunches: 1, devRugRate: 0, holders: 300 }
test('a token is judged by who holds its upgrade key, not by being upgradeable', () => {
  const up = [{ key: 'upgrade', label: 'Can replace the contract code' }]
  assert.equal(check({ ...base, livePowers: up, key: { kind: 'safe', threshold: 3, signers: 5 } }).go, true)
  assert.equal(check({ ...base, livePowers: up, key: { kind: 'wallet' } }).go, false)
  assert.equal(check({ ...base, livePowers: up }).go, false)
  assert.equal(check({ ...base, livePowers: [...up, { key: 'mint', label: 'Can mint new tokens' }], key: { kind: 'timelock', delay: 86400 * 2 } }).go, false)
})

test('a sampled token with no exact top-ten share is judged on its floor', async () => {
  const { check } = await import('../src/gate.js')
  const crowd = (f) => check(f).failed.includes('crowd')
  assert.equal(crowd({ top10Floor: 17 }), false)
  assert.equal(crowd({ top10Floor: 70 }), true)
  assert.equal(crowd({ top10: 20 }), false)
  assert.equal(crowd({}), true)
})

test('one vault holding over half the supply turns Qali back', async () => {
  const { check } = await import('../src/gate.js')
  assert.equal(check({ bigVault: 58 }).failed.includes('vault'), true)
  assert.equal(check({ bigVault: 40 }).failed.includes('vault'), false)
  assert.equal(check({}).failed.includes('vault'), false)
})
