// Qali's checks before a trip. A place that fails any check is turned back: Qali is never given a trip key for it.
// The facts come from the chain (inspect.js, holders.js). A check Qali could not read counts as failed, so missing data
// can never wave a place through.
import { keyReason } from './keyholder.js'

const num = (x) => typeof x === 'number' && Number.isFinite(x)
/** Code powers other than replacing the code, which the upgrade check judges by who holds the key. */
export const others = (powers) => powers.filter((p) => p.key !== 'upgrade')

// Catches: an explorer proved on the chain that a place Qali passed went bad (catches.js). The place itself is turned
// back from then on, and so is every other place from the same maker. No catch is never a failed read.
const CAUGHT_WORDS = { sold: 'the builder sold', swapped: 'its code was swapped', printed: 'new tokens were printed' }
const caught = (f) => {
  if (Array.isArray(f.caught) && f.caught.length) return 'An explorer proved ' + f.caught.map((k) => CAUGHT_WORDS[k] || 'something went wrong').join(' and ') + ' after Qali passed it.'
  if (num(f.makerCaught) && f.makerCaught > 0) return 'An explorer caught its maker going bad at ' + (f.makerCaught === 1 ? 'another place' : f.makerCaught + ' other places') + ' Qali passed.'
  return null
}

/** The checks, in the order Qali explains them. Each returns null when it passes, or the plain reason it fails. */
const CHECKS = [
  // From a sample, the top-ten share Qali saw is a floor: it still turns back when even the floor is 60% or more.
  // A contract made for the token (a staking vault) is left out of the top ten, so one that holds over half the
  // supply could hide a builder's stash: Qali turns back rather than take it on trust.
  ['vault', (f) => (num(f.bigVault) && f.bigVault > 50 ? 'One contract made for this token holds over half of it.' : null)],
  ['crowd', (f) => {
    const share = num(f.top10) ? f.top10 : num(f.top10Floor) ? f.top10Floor : null
    if (share === null) return 'Qali could not see who holds it.'
    return share >= 60 ? 'A handful of wallets own most of it.' : null
  }],
  ['sold', (f) => (typeof f.devSold !== 'boolean' ? 'Qali could not see whether the builder sold.' : f.devSold ? 'The builder has already sold.' : null)],
  ['hidden', (f) => {
    if (!num(f.dev) || !num(f.fromDevShare)) return 'Qali could not see the builder\'s wallets.'
    return f.dev + f.fromDevShare >= 15 ? 'The builder and the wallets it sent tokens to hold too much.' : null
  }],
  ['record', (f) => {
    if (!num(f.devLaunches) || !num(f.devRugRate)) return 'Qali could not read the builder\'s record.'
    if (f.launcher) return 'It was made by a launch service that has launched ' + f.devLaunches.toLocaleString('en-US') + ' tokens, so Qali cannot see the real builder.'
    if (f.devLaunches >= 5 && f.devRugRate >= 0.8) return 'The builder keeps launching tokens and selling them.'
    if (f.devLaunches >= 10) return 'The builder has launched ' + f.devLaunches + ' tokens from this wallet.'
    return null
  }],
  ['powers', (f) => { if (!Array.isArray(f.livePowers)) return 'Qali could not read what the code can do.'; const p = others(f.livePowers); return p.length ? 'Someone can still ' + p.map((x) => x.label.replace(/^Can /, '').toLowerCase()).join(', ') + '.' : null }],
  // Code that can be replaced is judged by who holds the key (keyholder.js): one wallet, a group where one signer is
  // enough, a wait under a day, or a contract Qali cannot read turns it back. A real multisig or a timelock is a note.
  ['upgrade', (f) => (Array.isArray(f.livePowers) && f.livePowers.some((p) => p.key === 'upgrade') ? keyReason(f.key) : null)],
  // The sell test (selltest.js) turns back only on what it proved. It cannot always run (a place nobody holds yet),
  // and the other checks still stand then, so a test that did not run is not a failure.
  ['sells', (f) => {
    if (f.sellBlocked) return 'Qali tried selling and the token would not let it.'
    if (num(f.sellTax) && f.sellTax >= 10) return 'Qali tried selling and the token kept ' + Math.round(f.sellTax) + '% of it.'
    if (num(f.walletTax) && f.walletTax >= 10) return 'The token keeps ' + Math.round(f.walletTax) + '% of every transfer.'
    return null
  }],
  // Liquidity (liquidity.js): turned back only on what the chain shows. A token with no ETH or USDG pool has nothing to read.
  ['pull', (f) => {
    if (num(f.liqWallet) && f.liqWallet >= 50) return (f.liqWalletIsBuilder ? 'The builder' : 'One wallet') + ' can pull ' + Math.floor(f.liqWallet * 10) / 10 + '% of the money out of its market.'
    if (num(f.liqBuilderPulled) && f.liqBuilderPulled >= 50) return 'The builder has already taken back ' + Math.round(f.liqBuilderPulled) + '% of the liquidity it put in.'
    return null
  }],
  // The wallet that paid for the builder's wallet (funding.js). Only a funder with a record of launching and selling
  // turns it back; a funder Qali could not read, or one with no launches, is not held against the builder.
  ['funded', (f) => (num(f.funderLaunches) && f.funderLaunches >= 5 && num(f.funderRugRate) && f.funderRugRate >= 0.8 ? 'The wallet that paid for the builder\'s wallet keeps launching tokens and selling them.' : null)],
  ['empty', (f) => (f.holders === 0 ? 'Nobody is there.' : null)],
  ['caught', caught],
]

/** Flags Qali mentions on the postcard but that never turn it back on their own, because they prove nothing about the builder. */
const FLAGS = [
  ['launch', (f) => (num(f.launchBlockShare) && f.launchBlockShare >= 30 ? 'A lot was bought in the first second.' : null)],
  ['bots', (f) => (num(f.flippers) && f.flippers >= 5 ? 'Bots were buying and selling fast.' : null)],
]

/** Decide a trip. `go` is false when any check fails; `reasons` says why in plain words, `flags` are notes only. */
export function check(f = {}) {
  const reasons = [], failed = [], flags = []
  for (const [key, run] of CHECKS) { const r = run(f); if (r) { reasons.push(r); failed.push(key) } }
  for (const [, run] of FLAGS) { const r = run(f); if (r) flags.push(r) }
  return { go: reasons.length === 0, reasons, failed, flags }
}

// Places that are not tokens (apps, collections, games) have nothing to hold or sell, so they get their own checks:
// is anyone actually using it, is the name honest, can one person swap the code under its users, and is the maker
// spraying out contracts. Read by discover.js.
const PLACE_CHECKS = [
  // Used means ten transactions of its own, or a named place whose code others copied ten times (a factory).
  ['used', (f) => (!num(f.uses) ? 'Qali could not count who uses it.' : f.uses >= 10 || (f.name && (f.copies || 0) >= 10) ? null : 'Hardly anyone has used it yet.')],
  ['lookalike', (f) => (f.lookalike ? 'Its name copies a known one with lookalike letters.' : null)],
  // Who holds the key (keyholder.js). Places read before it existed still carry the older `swap` answer.
  ['swap', (f) => ('key' in f ? keyReason(f.key, false) : f.swap === undefined ? 'Qali could not see who can change the code.' : f.swap === 'wallet' ? 'One wallet can replace its code at any time.' : null)],
  // A maker shipping many contracts is usually a developer iterating, so on its own that is only a note. Qali turns back
  // only when this place is itself a small throwaway contract (under 2 KB of code) from a wallet spraying them out.
  ['caught', caught],
  ['spree', (f) => (!num(f.deployerNew) ? 'Qali could not read who made it.' : f.deployerNew >= 10 && num(f.size) && f.size < SMALL ? 'Its maker sprayed out ' + f.deployerNew + ' small contracts this week.' : null)],
]
const SMALL = 2048
const PLACE_FLAGS = [
  ['group', (f) => (!('key' in f) && f.swap === 'group' ? 'A group wallet can change the code.' : null)],
  ['busy', (f) => (num(f.deployerNew) && f.deployerNew >= 10 && !(num(f.size) && f.size < SMALL) ? 'Its maker deployed ' + f.deployerNew + ' new contracts this week, often a sign they are still building.' : null)],
]

/** Decide a trip to a place that is not a token. Same shape as check(). */
export function checkPlace(f = {}) {
  const reasons = [], failed = [], flags = []
  for (const [key, run] of PLACE_CHECKS) { const r = run(f); if (r) { reasons.push(r); failed.push(key) } }
  for (const [, run] of PLACE_FLAGS) { const r = run(f); if (r) flags.push(r) }
  return { go: reasons.length === 0, reasons, failed, flags }
}
