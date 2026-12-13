// Live alarms: Qalibre doesn't wait for the deadline when the chain already answered.
// Pure function of the claim and a fresh snapshot, so it is easy to test and never guesses.
import { priceChange } from './verdict.js'

const share = (supply, x) => (BigInt(supply || 0) ? Number((x * 1000000n) / BigInt(supply)) / 1e4 : 0)

/**
 * Returns { alarms: [{ key, text }], resolve: 'held' | 'broke' | null, state } for a watched claim.
 * `state` is what to store so the same alarm never fires twice.
 */
export function check(w, s, state = {}) {
  const alarms = []
  let resolve = null
  const sym = `$${w.symbol}`
  const next = { ...state }

  // The creator moving tokens out of their wallet.
  if (w.creator && BigInt(w.dev0 || 0) > 0n) {
    const out = share(w.supply, BigInt(w.dev0) - BigInt(s.dev))
    const last = state.dev || 0
    if (out >= 1 && out >= last + 2) {
      next.dev = Math.floor(out)
      if (w.kind === 'dev') resolve = 'broke'
      else alarms.push({ key: 'dev', text: `the dev wallet just moved out ${out.toFixed(1)}% of ${sym} supply` })
    }
  }

  // Liquidity pulled from the pool the price is read from.
  const liq0 = BigInt(w.liq0 || 0), liq = BigInt(s.liq || 0)
  if (liq0 > 0n && !state.liq && liq * 2n < liq0) {
    next.liq = 1
    alarms.push({ key: 'liq', text: liq === 0n ? `all liquidity in the ${sym} pool is gone` : `more than half the liquidity in the ${sym} pool was pulled` })
  }

  const move = priceChange(w.sqrt0, s.sqrt, !!w.token_is0)
  if (move !== null && move <= -0.5 && !state.crash) {
    next.crash = 1
    if (w.kind === 'up' || w.kind === 'target') resolve = resolve || 'broke'
    else alarms.push({ key: 'crash', text: `${sym} is down ${Math.round(-move * 100)}% since the call` })
  }

  // Promises kept early are printed early too.
  if (w.kind === 'target' && move !== null && 1 + move >= w.target) resolve = 'held'
  if (w.kind === 'burn' && BigInt(s.dead) > BigInt(w.dead0 || 0)) resolve = 'held'

  return { alarms, resolve, state: next }
}
