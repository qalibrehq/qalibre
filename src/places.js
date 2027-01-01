// Builders claim the place Qali discovered for their token. Qali finds every launch on its own; claiming is
// how a builder makes the visit worth more: a souvenir every visiting Qali brings home, and optionally one
// function on the builder's own contract that runs for the Qali, like a free mint.
//
// Only the wallet that launched the token can claim it, by signing a message that spells out exactly what it
// sets. The signed text is the record: the server reads the choices back out of it, so nothing can be swapped
// between signing and saving. The choice is then written on-chain (Trips.setPlace) by the relayer.
import { randomBytes } from 'node:crypto'
import { parseAbi, getAddress, isAddress, toFunctionSelector, verifyMessage, createWalletClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { clientFor, chain } from './trip.js'

export const TRIPS_ABI = parseAbi([
  'function bring(address place) returns (bool)',
  'function setPlace(address place, bool souvenir, address target, bytes4 selector)',
  'function places(address) view returns (bool souvenir, address target, bytes4 selector)',
  'event Brought(address indexed explorer, address indexed place, uint256 visitor, bool souvenir, bool action)',
])

const now = () => Math.floor(Date.now() / 1000)
const FN = /^[A-Za-z_][A-Za-z0-9_]{0,40}\(address\)$/

/** Check what a builder typed. Returns the cleaned choice or throws a plain reason. */
export function choice({ souvenir, target, fn }) {
  const name = String(souvenir || '').replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > 32) throw new Error('Name the souvenir in 2 to 32 characters.')
  if (/[\n\r<>]/.test(name)) throw new Error('Use plain letters for the souvenir name.')
  const t = String(target || '').trim(), f = String(fn || '').replace(/\s+/g, '')
  if (!t && !f) return { souvenir: name, target: null, fn: null }
  if (!isAddress(t)) throw new Error('The contract address is not a Robinhood Chain address.')
  if (!FN.test(f)) throw new Error('The function must take one address, like mint(address).')
  return { souvenir: name, target: getAddress(t), fn: f }
}

export function places(db, { rpc, chainId, trips, relayerKey, host, avoid = [] }) {
  db.run(`CREATE TABLE IF NOT EXISTS places (
    token    TEXT PRIMARY KEY COLLATE NOCASE,
    creator  TEXT NOT NULL,
    souvenir TEXT NOT NULL,
    target   TEXT,
    fn       TEXT,
    message  TEXT NOT NULL,
    signature TEXT NOT NULL,
    at       INTEGER NOT NULL,
    tx       TEXT,
    live     INTEGER NOT NULL DEFAULT 0
  )`)
  const on = !!(rpc && trips && relayerKey)
  const client = rpc ? clientFor(rpc, chainId) : null
  const relayer = on ? createWalletClient({ chain: chain(rpc, chainId), transport: http(rpc), account: privateKeyToAccount(relayerKey) }) : null
  const nonces = new Map()

  // Who may claim: the wallet that launched a token, or the wallet that deployed an app or collection (discover.js).
  const creatorOf = (token) => db.get('SELECT creator FROM tokens WHERE address = ? COLLATE NOCASE', token)?.creator
    || (() => { try { return db.get("SELECT deployer FROM contracts WHERE address = ? COLLATE NOCASE AND type != 'token'", token)?.deployer } catch { return null } })() || null
  const get = (token) => db.get('SELECT token, creator, souvenir, target, fn, at, tx, live FROM places WHERE token = ? COLLATE NOCASE', token) || null

  /** The exact text the launch wallet signs. Every choice is in it. */
  function message(token, c) {
    if (!isAddress(token)) throw new Error('That is not a Robinhood Chain address.')
    const creator = creatorOf(token)
    if (!creator) throw new Error('Qali has not found who made this place yet.')
    const x = choice(c)
    for (const [n, exp] of nonces) if (exp < Date.now()) nonces.delete(n)
    const n = randomBytes(12).toString('hex')
    nonces.set(n, Date.now() + 15 * 60_000)
    return {
      creator: getAddress(creator),
      message: [`Claim this place on Qalibre at ${host}`, '', `Token: ${getAddress(token)}`, `Souvenir: ${x.souvenir}`,
        `Action: ${x.target ? `${x.target} ${x.fn}` : 'none'}`, '',
        'Every Qali that visits brings the souvenir home. This signature costs nothing and moves nothing.', '',
        `Nonce: ${n}`].join('\n'),
    }
  }

  /** Read the choices back out of a signed message. */
  function read(msg) {
    const m = String(msg || '')
    const g = (k) => m.match(new RegExp(`^${k}: (.+)$`, 'm'))?.[1]?.trim()
    const token = g('Token'), souvenir = g('Souvenir'), action = g('Action'), n = g('Nonce')
    if (!m.startsWith(`Claim this place on Qalibre at ${host}\n`) || !token || !souvenir || !action || !n) throw new Error('That claim could not be read.')
    const [target, fn] = action === 'none' ? [null, null] : action.split(' ')
    return { token, n, ...choice({ souvenir, target, fn }) }
  }

  /** Save a signed claim and write it on-chain. */
  async function claim(msg, signature) {
    const c = read(msg)
    if (!nonces.has(c.n) || nonces.get(c.n) < Date.now()) throw new Error('This claim expired. Start again.')
    const creator = creatorOf(c.token)
    if (!creator) throw new Error('Qali has not found who made this place yet.')
    let ok = false
    try { ok = await verifyMessage({ address: getAddress(creator), message: msg, signature }) } catch {}
    if (!ok && client) try { ok = await client.verifyMessage({ address: getAddress(creator), message: msg, signature }) } catch {}
    if (!ok) throw new Error('Only the wallet that made this place can claim it.')
    nonces.delete(c.n)
    if (c.target) {
      if ([trips, ...avoid].filter(Boolean).some((a) => getAddress(a) === c.target)) throw new Error('Pick a contract of your own.')
      const code = client ? await client.getCode({ address: c.target }).catch(() => null) : '0x00'
      if (!code || code === '0x' || /^0xef0100/i.test(code)) throw new Error('There is no contract at that address on Robinhood Chain.')
    }
    db.run(`INSERT INTO places (token, creator, souvenir, target, fn, message, signature, at, live) VALUES (?,?,?,?,?,?,?,?,0)
      ON CONFLICT(token) DO UPDATE SET souvenir = excluded.souvenir, target = excluded.target, fn = excluded.fn, message = excluded.message,
      signature = excluded.signature, at = excluded.at, tx = NULL, live = 0`, getAddress(c.token), getAddress(creator), c.souvenir, c.target, c.fn, msg, signature, now())
    await publish(c.token).catch((e) => console.log('place publish failed', c.token, String(e.shortMessage || e.message).split('\n')[0]))
    return get(c.token)
  }

  /** Write a claimed place on-chain. Safe to run again: it sets the same values. */
  async function publish(token) {
    const p = get(token)
    if (!on || !p || p.live) return p
    const hash = await relayer.writeContract({ address: trips, abi: TRIPS_ABI, functionName: 'setPlace',
      args: [getAddress(p.token), true, p.target || '0x0000000000000000000000000000000000000000', p.fn ? toFunctionSelector(`function ${p.fn}`) : '0x00000000'] })
    const rc = await client.waitForTransactionReceipt({ hash, timeout: 60_000 })
    if (rc.status !== 'success') throw new Error('setPlace reverted')
    db.run('UPDATE places SET tx = ?, live = 1 WHERE token = ? COLLATE NOCASE', hash, p.token)
    return get(token)
  }

  /** Claims saved while Trips was off, or whose write failed, are written later. */
  async function catchUp() {
    if (!on) return 0
    const todo = db.all('SELECT token FROM places WHERE live = 0 ORDER BY at LIMIT 5')
    for (const { token } of todo) await publish(token).catch(() => {})
    return todo.length
  }

  return { on, get, message, claim, publish, catchUp, trips }
}
