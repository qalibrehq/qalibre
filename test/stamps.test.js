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
  const one = postcard({ ...place, facts: { holders: 1, flags: [] } }, 'sunset')
  assert.match(one, /1 wallet holds it/)
  const many = postcard({ ...place, facts: { type: 'nft', uses: 7796, flags: [] } }, 'sunset')
  assert.match(many, /7,796 transactions so far/)
})
