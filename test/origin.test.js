import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firstMint } from '../src/origin.js'

test('the launch is the oldest mint, by block then log order', () => {
  const l = (b, i, tx) => ({ blockNumber: '0x' + b.toString(16), logIndex: '0x' + i.toString(16), transactionHash: tx })
  assert.deepEqual(firstMint([l(900, 1, 'c'), l(500, 7, 'b'), l(500, 2, 'a')]), { block: 500, index: 2, tx: 'a' })
})

test('no mint on the chain means no launch found', () => {
  assert.equal(firstMint([]), null)
})
