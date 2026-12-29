import { test } from 'node:test'
import assert from 'node:assert/strict'
import { partial } from '../src/holders.js'

const A = '0x00000000000000000000000000000000000000aa'
const B = '0x00000000000000000000000000000000000000bb'

test('a full history from the mint is complete', () => {
  assert.equal(partial(1000n, new Map([[A, 600n], [B, 400n]])), false)
})

test('a window that starts after the launch is partial', () => {
  // B sends tokens it got before the window began, so its balance goes below zero
  assert.equal(partial(0n, new Map([[A, 300n], [B, -300n]])), true)
  assert.equal(partial(500n, new Map([[A, 800n], [B, -300n]])), true)
})
