// Who really holds a token, rebuilt from its Transfer logs: the dev's share, the top wallets,
// wallets the dev handed tokens to, and wallets that bought in the launch block (bundles and snipers).
import { getAddress } from 'viem'
import { logs, rpc, isContract, sortOut, POOL_MANAGER, DEAD } from './chain.js'

// Past this many transfers the history is too big to rebuild on the server: Qali says it could not see who holds it.
export const MAX_TRANSFERS = 60_000
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ZERO = '0x0000000000000000000000000000000000000000'
const who = (t) => getAddress('0x' + t.slice(26))
const pct = (x, total) => (total ? Number((x * 10000n) / total) / 100 : 0)

/** True when the logs Qali read start after the token was made: some wallet sends more than it ever
 *  received, or no mint is in sight. Shares worked out from such a window are wrong, so none are given. */
export function partial(minted, bal) {
  if (minted <= 0n) return true
  for (const [w, v] of bal) if (w !== ZERO && v < 0n) return true
  return false
}

/** Holder picture of a token from its first block to now. `dev` is the creator, if known. `curves` are a launchpad's
 *  own markets for the token (a Moona curve): like the pool manager they hold supply nobody owns yet, so they are
 *  not counted as holders, and tokens leaving or reaching them are buys and sells. */
export async function holders(token, fromBlock, toBlock, dev = null, curves = []) {
  const markets = new Set([POOL_MANAGER, ...curves.filter(Boolean).map((c) => getAddress(c))])
  const held = (m) => [...markets].reduce((s, a) => s + (m.get(a) || 0n), 0n)
  const list = await logs({ address: token, topics: [TRANSFER] }, fromBlock, toBlock, { left: MAX_TRANSFERS })
  const bal = new Map()
  const firstIn = new Map() // wallet -> first block it received tokens
  const fromDev = new Set()
  let minted = 0n
  // Trades: tokens leaving a market (the pool manager or a curve) are buys, tokens arriving are sells.
  const buys = new Map(), sells = new Map() // wallet -> [blocks]
  const note = (m, w, b) => (m.get(w) || m.set(w, []).get(w)).push(b)
  // Net flow per transaction, so routers that pass tokens straight through cancel out.
  const txs = new Map()
  const add = (w, v) => bal.set(w, (bal.get(w) || 0n) + v)
  // A creator's own buy at launch: on Moona it leaves the curve in the same transaction that minted the supply and
  // sits in a lock contract that pays the creator out later. Those tokens are the creator's, not an outside holder's.
  const pads = new Set(curves.filter(Boolean).map((c) => getAddress(c)))
  const mintTx = list.find((l) => who(l.topics[1]) === ZERO)?.transactionHash
  const locks = new Set()
  for (const l of list) {
    const f = who(l.topics[1]), t = who(l.topics[2]), v = BigInt(l.data)
    const block = Number(BigInt(l.blockNumber))
    if (f === ZERO) minted += v; else add(f, -v)
    add(t, v)
    if (!firstIn.has(t)) firstIn.set(t, block)
    const tx = txs.get(l.transactionHash) || txs.set(l.transactionHash, { block, net: new Map() }).get(l.transactionHash)
    tx.net.set(f, (tx.net.get(f) || 0n) - v)
    tx.net.set(t, (tx.net.get(t) || 0n) + v)
    if (dev && f === getAddress(dev) && !markets.has(t)) fromDev.add(t)
    if (l.transactionHash === mintTx && pads.has(f) && t !== (dev && getAddress(dev))) locks.add(t)
  }
  const burned = (bal.get(DEAD) || 0n) + (bal.get(ZERO) || 0n)
  const supply = minted - burned
  if (partial(minted, bal) || supply <= 0n) return null // history starts after the launch, shares would be wrong
  const skip = new Set([ZERO, DEAD, ...markets, ...locks])
  const dust = supply / 100000n // under 0.001% is noise
  const wallets = [...bal].filter(([w, v]) => v > dust && !skip.has(w)).sort((a, b) => (b[1] > a[1] ? 1 : -1))
  const launch = list.length ? Number(BigInt(list[0].blockNumber)) : fromBlock
  const early = wallets.filter(([w]) => firstIn.get(w) !== undefined && firstIn.get(w) <= launch + 1 && w !== (dev && getAddress(dev)))
  const sum = (arr) => arr.reduce((s, [, v]) => s + v, 0n)
  const lockBal = [...locks].reduce((s, w) => s + (bal.get(w) || 0n), 0n)
  const devBal = (dev ? bal.get(getAddress(dev)) || 0n : 0n) + lockBal
  const insiders = wallets.filter(([w]) => fromDev.has(w))
  // Pools and contracts built for this token (staking vaults) hold for many people, so they are not holders.
  const { pools, vaults, contract } = await sortOut(token, wallets)
  const poolBal = sum(wallets.filter(([w]) => pools.has(w))), vaultBal = sum(wallets.filter(([w]) => vaults.has(w)))
  const people = wallets.filter(([w]) => !pools.has(w) && !vaults.has(w))
  const top = people.slice(0, 10)
  for (const { block, net } of txs.values()) {
    const pm = held(net)
    if (pm === 0n) continue
    for (const [w, d] of net) {
      if (markets.has(w) || locks.has(w) || w === ZERO) continue
      if (pm < 0n && d > 0n) note(buys, w, block)
      if (pm > 0n && d < 0n) note(sells, w, block)
    }
  }
  // Flippers: bought and sold again within 20 blocks, the usual signature of bots.
  let flippers = 0
  for (const [w, bb] of buys) { const ss = sells.get(w); if (ss && bb.some((b) => ss.some((x) => x >= b && x - b <= 20))) flippers++ }
  const count = (m) => [...m.values()].reduce((n, a) => n + a.length, 0)
  const trades = { buys: count(buys), sells: count(sells), buyers: buys.size, sellers: sells.size, flippers, devSold: !!(dev && sells.has(getAddress(dev))) }
  return {
    trades,
    transfers: list.length,
    holders: people.length,
    supply: supply.toString(),
    inPool: pct(held(bal) + poolBal, supply),
    inVaults: pct(vaultBal, supply),
    bigVault: pct(wallets.filter(([w]) => vaults.has(w)).reduce((m, [, v]) => (v > m ? v : m), 0n), supply),
    dev: pct(devBal, supply),
    locked: pct(lockBal, supply),
    top10: pct(sum(top), supply),
    launchBlockBuyers: early.length,
    launchBlockShare: pct(sum(early), supply),
    fromDev: insiders.length,
    fromDevShare: pct(sum(insiders), supply),
    top: top.map(([w, v]) => ({ wallet: w, share: pct(v, supply), contract: contract(w), early: early.some(([e]) => e === w), fromDev: fromDev.has(w) })),
  }
}
