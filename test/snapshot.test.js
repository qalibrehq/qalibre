import { test } from 'node:test'
import assert from 'node:assert/strict'
import { soldIn, SWAPS } from '../src/snapshot.js'

const V4_SWAP = [...SWAPS][0]
const MODIFY_LIQUIDITY = '0xf208f4912782fd25c7f114ca3723a2d5dd6f3bcc3ac8db5af63baa85f711d5ec'
const out = (tx) => ({ transactionHash: tx, topics: [] })
const receipt = (tx, topics) => ({ transactionHash: tx, logs: topics.map((t) => ({ topics: [t] })) })

test('tokens leaving the builder in a swap are a sale', () => {
  assert.equal(soldIn([out('0xa')], [receipt('0xa', [V4_SWAP])]), true)
})

test('adding liquidity or sending tokens away is not a sale', () => {
  assert.equal(soldIn([out('0xa'), out('0xb')], [receipt('0xa', [MODIFY_LIQUIDITY]), receipt('0xb', [])]), false)
})

test('a swap in some other transaction does not count', () => {
  assert.equal(soldIn([out('0xa')], [receipt('0xb', [V4_SWAP]), receipt('0xa', [])]), false)
})

test('a missing receipt is not a sale', () => {
  assert.equal(soldIn([out('0xa')], [null]), false)
})
