import { test } from 'node:test'
import assert from 'node:assert/strict'
import { oauthHeader, targetOf, openText, doneText } from '../src/xbot.js'

test('oauth signature matches the worked example in X’s OAuth 1.0a docs', () => {
  const status = encodeURIComponent('Hello Ladies + Gentlemen, a signed OAuth request!').replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
  const h = oauthHeader('POST', `https://api.twitter.com/1.1/statuses/update.json?include_entities=true&status=${status}`, {
    key: 'xvz1evFS4wEEPTGEFPHBog', secret: 'kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw',
    token: '370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb', tokenSecret: 'LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE',
  }, 'kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg', 1318622958)
  assert.equal(decodeURIComponent(h.match(/oauth_signature="([^"]+)"/)[1]), 'hCtSmYh+iHYCEqBWrE7C7hYmtUk=')
})

test('a mention points at a linked post first, then the post it replies to', () => {
  assert.equal(targetOf({ id: '9', entities: { urls: [{ expanded_url: 'https://x.com/a/status/123' }] }, referenced_tweets: [{ type: 'replied_to', id: '456' }] }), '123')
  assert.equal(targetOf({ id: '9', referenced_tweets: [{ type: 'replied_to', id: '456' }] }), '456')
  assert.equal(targetOf({ id: '9', text: 'hello' }), null)
})

test('replies carry no links, so X bills them at the cheap rate', () => {
  const w = { id: 7, symbol: 'CAT', caller: '@moon', claim: 'Dev will never sell', lock_block: 136712408, status: 'watching', due: 1000 + 24 * 3600 }
  const t = openText(w, 1000)
  assert.ok(!/https?:|\.app|\.com/.test(t))
  assert.match(t, /in 24 hours/)
  const d = doneText({ ...w, check_block: 136900000 }, { verdict: 'broke', facts: [['dev wallet', 'moved out 6.20% of supply', 'bad']] })
  assert.match(d, /^DIDN'T HOLD\./)
  assert.ok(!/https?:|\.app|\.com/.test(d))
})
