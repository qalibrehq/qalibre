import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parsePostUrl, postedAt } from '../src/x.js'

test('reads post links from x.com, twitter.com and mobile links', () => {
  assert.deepEqual(parsePostUrl('https://x.com/some_caller/status/1867000000000000000?s=46'), { handle: 'some_caller', id: '1867000000000000000' })
  assert.deepEqual(parsePostUrl('twitter.com/a/status/1867000000000000000'), { handle: 'a', id: '1867000000000000000' })
  assert.deepEqual(parsePostUrl('https://mobile.twitter.com/a/statuses/1867000000000000000'), { handle: 'a', id: '1867000000000000000' })
  assert.equal(parsePostUrl('https://example.com/a/status/1867000000000000000'), null)
  assert.equal(parsePostUrl('not a link'), null)
})

test('a post ID carries the second it was posted', () => {
  // 1867000000000000000 >> 22 = 445127487182 ms after the X epoch (1288834974657 ms): 2024-12-12 00:14:21 UTC
  assert.equal(postedAt('1867000000000000000'), Math.floor((445127487182 + 1288834974657) / 1000))
  assert.equal(new Date(postedAt('1867000000000000000') * 1000).toISOString(), '2024-12-12T00:14:21.000Z')
})
