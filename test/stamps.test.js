import { test } from 'node:test'
import assert from 'node:assert/strict'
import { postcard, passStamp } from '../src/wander-site.js'

const place = { id: 7, token: '0x' + 'ab'.repeat(20), symbol: 'MOSAIC', name: 'Mosaic', go: 1, kind: 'launch', reasons: [], flags: [], facts: {}, scene: 'harbour', at: Math.floor(Date.now() / 1000) }

test('the first visitor gets its own stamp and its own words', () => {
  const card = postcard(place, 'sunset', { trip: { visitor: 1 } })
  assert.match(card, /stamp in first/)
  assert.match(card, /QALI GOT THERE FIRST/)
  assert.match(card, /visitor number one/)
  assert.match(passStamp(place, { visitor: 1 }), /FIRST VISITOR/)
})

test('every later visitor keeps its number', () => {
  const card = postcard(place, 'sunset', { trip: { visitor: 12 } })
  assert.doesNotMatch(card, /first/)
  assert.match(card, /visitor number 12/)
  assert.match(passStamp(place, { visitor: 12 }), /VISITOR #12/)
})

test('a visit with nothing to add ends on one full stop', () => {
  const card = postcard(place, 'sunset', { trip: { visitor: 12 } })
  assert.doesNotMatch(card, /\. \.|\.\./)
})

test('counts read like a person wrote them', () => {
  const lots = postcard({ ...place, facts: { holders: 1234, flags: [] } }, 'sunset')
  assert.match(lots, /1,234 wallets hold it/)
  const many = postcard({ ...place, facts: { type: 'nft', uses: 7796, flags: [] } }, 'sunset')
  assert.match(many, /7,796 transactions so far/)
})

test('a brand-new place shows no wallet counts, only that Qali got there early', () => {
  const fresh = postcard({ ...place, facts: { holders: 2, top10: 0.7, creator: '0x' + 'cd'.repeat(20), devSold: false, pons: true, flags: [] } }, 'sunset')
  assert.doesNotMatch(fresh, /wallets? (hold|here)/)
  assert.doesNotMatch(fresh, /top 10/i)
  assert.match(fresh, /I got here early, and nothing on the chain worried me\./)
  assert.match(fresh, /Made on Pons/)
})
