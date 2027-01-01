// Who holds the upgrade key. A contract whose code can be replaced is only as safe as whoever can replace it, so
// Qali follows the key from the proxy (its admin, or its owner for proxies that upgrade themselves) through any
// admin contract in between, to what really holds it:
//   - nobody (the key was given up),
//   - a person's wallet (the builder's own, or another),
//   - a Safe multisig, with how many signers must agree out of how many,
//   - a timelock, with how long every change waits before it can run,
//   - or a contract Qali cannot read.
// Everything is read from the chain: a Safe answers getThreshold() and getOwners(), a timelock getMinDelay() or
// delay(), an admin contract owner().
import { getAddress } from 'viem'
import { rpc, isContract } from './chain.js'

const SEL = { threshold: '0xe75235b8', owners: '0xa0e67e2b', minDelay: '0xf27a0c92', delay: '0x6a42b8f8', owner: '0x8da5cb5b' }
const word = (h) => (typeof h === 'string' && h.length === 66 ? BigInt(h) : null)
const addr = (h) => { const w = word(h); return w && w >> 160n === 0n && w > 0xffffn ? getAddress('0x' + h.slice(-40)) : null }
const dead = (a) => /^0x0{36}(0{4}|dead)$/i.test(a)
const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

/** What holds the key at one address, from one batch of reads. `next` is an admin contract's own owner. Pure. */
export function classify(at, [code, threshold, owners, minDelay, delay, owner]) {
  if (!isContract(code)) return { kind: 'wallet', holder: at }
  const t = word(threshold)
  const n = typeof owners === 'string' && owners.length >= 130 ? BigInt('0x' + owners.slice(66, 130)) : null
  if (t && n && t <= n && n <= 100n) return { kind: 'safe', holder: at, threshold: Number(t), signers: Number(n) }
  const d = word(minDelay) ?? word(delay)
  if (d !== null && d < 10n * 365n * 86400n) return { kind: 'timelock', holder: at, delay: Number(d) }
  if (word(owner) === 0n) return { kind: 'admin', holder: at, next: null } // an admin contract whose owner gave the key up
  const o = addr(owner)
  if (o && !same(o, at)) return { kind: 'admin', holder: at, next: dead(o) ? null : o }
  return { kind: 'contract', holder: at }
}

/** Who holds the upgrade key of an inspected contract (inspect.js). Null when the code cannot be replaced. */
export async function keyHolder(code, builder = null) {
  if (!code?.live?.some((p) => p.key === 'upgrade')) return null
  let at = code.proxy?.admin || code.owner
  if (!at) return code.renounced === true ? null : { kind: 'unknown' }
  for (let hop = 0; hop < 4; hop++) {
    const r = await rpc([['eth_getCode', [at, 'latest']], ...Object.values(SEL).map((data) => ['eth_call', [{ to: at, data }, 'latest']])])
    const k = classify(at, r)
    if (k.kind !== 'admin') return { ...k, builder: (k.kind === 'wallet' && same(at, builder)) || undefined }
    if (!k.next) return null // the admin contract's owner gave the key up
    at = k.next
  }
  return { kind: 'contract', holder: at }
}

const days = (s) => (s >= 86400 ? Math.round(s / 86400) + ' day' + (Math.round(s / 86400) === 1 ? '' : 's') : Math.max(1, Math.round(s / 3600)) + ' hour' + (Math.round(s / 3600) === 1 ? '' : 's'))
export const MIN_DELAY = 86400

/** Why Qali turns back because of who holds the key, or null. `strict` also turns back from a contract it cannot read. Pure. */
export function keyReason(k, strict = true) {
  if (k === undefined) return 'Qali could not see who can change its code.'
  if (!k) return null
  if (k.kind === 'unknown') return 'Qali could not see who can change its code.'
  if (k.kind === 'wallet') return (k.builder ? "The builder's own wallet" : 'One wallet') + ' can replace its code at any time.'
  if (k.kind === 'safe' && k.threshold < 2) return 'Its code can be replaced by a group wallet where one signer is enough.'
  if (k.kind === 'timelock' && k.delay < MIN_DELAY) return 'Its code can be replaced after a wait of only ' + days(k.delay) + '.'
  if (k.kind === 'contract' && strict) return 'A contract Qali cannot read can replace its code.'
  return null
}

/** The postcard line for the key, or null when there is nothing to say. Pure. */
export function keyLine(k) {
  if (k === null) return ['Nobody can replace its code', 'good']
  if (!k || k.kind === 'unknown') return null
  if (k.kind === 'wallet') return [(k.builder ? "The builder's own wallet" : 'One wallet') + ' can replace its code', 'bad']
  if (k.kind === 'safe') return k.threshold < 2 ? ['One signer of a group wallet can replace its code', 'bad'] : [k.threshold + ' of ' + k.signers + ' signers must agree to change its code', 'note']
  if (k.kind === 'timelock') return ['Changes to its code wait ' + days(k.delay) + ' in a timelock', k.delay < MIN_DELAY ? 'bad' : 'note']
  return ['A contract Qali cannot read can change its code', 'note']
}
