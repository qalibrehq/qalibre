import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../src/alarms.js'

const w = { symbol: 'X', creator: '0xabc', supply: '1000000', dev0: '100000', dead0: '0', sqrt0: '1000', liq0: '1000', token_is0: 0 }
const s = { dev: '100000', dead: '0', sqrt: '1000', liq: '1000' }

test('quiet chain, no alarm', () => {
  const r = check({ ...w, kind: 'up' }, s)
  assert.equal(r.alarms.length, 0)
  assert.equal(r.resolve, null)
})

test('dev dump breaks a dev promise at once', () => {
  assert.equal(check({ ...w, kind: 'dev' }, { ...s, dev: '50000' }).resolve, 'broke')
})

test('dev move on other calls is an alarm, and fires once', () => {
  const r = check({ ...w, kind: 'up' }, { ...s, dev: '80000' })
  assert.match(r.alarms[0].text, /moved out 2\.0%/)
  assert.equal(check({ ...w, kind: 'up' }, { ...s, dev: '80000' }, r.state).alarms.length, 0)
  assert.equal(check({ ...w, kind: 'up' }, { ...s, dev: '50000' }, r.state).alarms.length, 1)
})

test('liquidity pull and crash', () => {
  const r = check({ ...w, kind: 'dev' }, { ...s, liq: '0', sqrt: '2000' })
  assert.deepEqual(r.alarms.map((a) => a.key), ['liq', 'crash'])
  assert.equal(check({ ...w, kind: 'up' }, { ...s, sqrt: '2000' }).resolve, 'broke')
})

test('targets and burns settle early when met', () => {
  assert.equal(check({ ...w, kind: 'target', target: 2 }, { ...s, sqrt: '700' }).resolve, 'held')
  assert.equal(check({ ...w, kind: 'burn' }, { ...s, dead: '1' }).resolve, 'held')
})

test('buttons drop links Telegram would refuse', async () => {
  const { buttons } = await import('../src/telegram.js')
  assert.equal(buttons([[{ text: 'a', url: 'http://127.0.0.1:8787/r/1' }]]), undefined)
  assert.deepEqual(buttons([[{ text: 'a', url: 'https://qalibre.app/r/1' }]]), { inline_keyboard: [[{ text: 'a', url: 'https://qalibre.app/r/1' }]] })
})

test('only public usernames get a caller link', async () => {
  const { who } = await import('../src/pages.js')
  assert.match(who('@beatmaxi_rh'), /href="\/@beatmaxi_rh"/)
  assert.doesNotMatch(who('@beatmaxi_rh', 'tg'), /href/)
  assert.doesNotMatch(who('Dora'), /href/)
})
