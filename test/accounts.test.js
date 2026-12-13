import { test } from 'node:test'
import assert from 'node:assert/strict'
process.env.RPC_URL = 'http://127.0.0.1:9' // no chain in tests: the smart-wallet path must fail closed
const { privateKeyToAccount, generatePrivateKey } = await import('viem/accounts')
const { open } = await import('../src/db.js')
const { accounts } = await import('../src/accounts.js')

const setup = () => accounts(open(':memory:'), null, { BASE_URL: 'https://qalibre.app' })

test('wallet sign-in works once per message, only for the signer, only for this site', async () => {
  const a = setup(), me = privateKeyToAccount(generatePrivateKey()), other = privateKeyToAccount(generatePrivateKey())
  const m = a.walletMessage()
  const sig = await me.signMessage({ message: m })
  assert.ok((await a.signInWallet(me.address, m, sig)).token)
  await assert.rejects(a.signInWallet(me.address, m, sig), /expired/) // replay
  const m2 = a.walletMessage()
  await assert.rejects(a.signInWallet(me.address, m2, await other.signMessage({ message: m2 })), /doesn’t match/) // wrong signer
  const forged = m2.replace('qalibre.app', 'evil.example')
  await assert.rejects(a.signInWallet(me.address, forged, await me.signMessage({ message: forged })), /expired/) // other site
  await assert.rejects(a.signInWallet(me.address, 'Nonce: 0123456789abcdef01234567', sig), /expired/) // made-up nonce
})

test('the same wallet always gets the same account', async () => {
  const a = setup(), me = privateKeyToAccount(generatePrivateKey())
  const once = async () => { const m = a.walletMessage(); return (await a.signInWallet(me.address, m, await me.signMessage({ message: m }))).user.id }
  assert.equal(await once(), await once())
})

test('the database keeps only a hash of each sign-in token, and the cookie still works', async () => {
  const db = open(':memory:'), a = accounts(db, null, { BASE_URL: 'https://qalibre.app' }), me = privateKeyToAccount(generatePrivateKey())
  const m = a.walletMessage()
  const { token } = await a.signInWallet(me.address, m, await me.signMessage({ message: m }))
  assert.equal(db.get('SELECT count(*) n FROM sessions WHERE token = ?', token).n, 0)
  assert.ok(a.session({ headers: { cookie: `qs=${token}` } }))
  a.signOut(token)
  assert.equal(a.session({ headers: { cookie: `qs=${token}` } }), null)
})
