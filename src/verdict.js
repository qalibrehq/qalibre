// Turns two snapshots into facts and a verdict. Only what the chain shows; no opinions.

const pct = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(Math.abs(n) < 10 ? 1 : 0)}%`

/** Price change of the token against its pool's other currency, as a fraction (0.25 = +25%).
 *  sqrtPriceX96 is sqrt(currency1 per currency0): the token's price moves with (b/a)^2 when it is
 *  currency0, and with (a/b)^2 when it is currency1. */
export function priceChange(sqrt0, sqrt1, tokenIs0 = false) {
  let a = BigInt(sqrt0 || 0), b = BigInt(sqrt1 || 0)
  if (a === 0n || b === 0n) return null
  if (tokenIs0) [a, b] = [b, a]
  return Number((a * a * 1000000n) / (b * b)) / 1e6 - 1
}

export function judge(w) {
  const supply = BigInt(w.supply || 0)
  const share = (x) => (supply ? Number((BigInt(x) * 1000000n) / supply) / 1e4 : 0) // percent of supply
  const devOut = share(BigInt(w.dev0) - BigInt(w.dev1))
  const burned = share(BigInt(w.dead1) - BigInt(w.dead0))
  const move = priceChange(w.sqrt0, w.sqrt1, !!w.token_is0)

  const facts = []
  if (!w.creator) facts.push(['dev wallet', 'unknown for this token', ''])
  else if (BigInt(w.dev0) > 0n || BigInt(w.dev1) > 0n)
    facts.push(['dev wallet', devOut > 0.0001 ? `moved out ${devOut.toFixed(2)}% of supply` : devOut < -0.0001 ? `added ${(-devOut).toFixed(2)}% of supply` : 'no change', devOut > 0.0001 ? 'bad' : ''])
  else facts.push(['dev wallet', 'held none at the call', ''])
  if (move !== null) facts.push(['price since the call', Math.abs(move) < 0.0005 ? 'no change' : pct(move * 100), move <= -0.0005 ? 'bad' : move >= 0.0005 ? 'good' : ''])
  if (burned > 0) facts.push(['burned since the call', `${burned.toFixed(2)}% of supply`, 'good'])

  let verdict = 'recorded'
  if (w.kind === 'dev') verdict = !w.creator || BigInt(w.dev0) === 0n ? 'recorded' : devOut > 0.1 ? 'broke' : 'held'
  if (w.kind === 'burn') verdict = burned > 0 ? 'held' : 'broke'
  if (w.kind === 'target' && move !== null) verdict = 1 + move >= w.target ? 'held' : 'broke'
  if (w.kind === 'up' && move !== null) verdict = move > 0 ? 'held' : 'broke'
  return { verdict, facts, devOut, burned, move }
}

export const VERDICT = { held: 'HELD UP', broke: "DIDN'T HOLD", recorded: 'ON RECORD' }
