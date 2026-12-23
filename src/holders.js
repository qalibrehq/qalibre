// Who really holds a token, rebuilt from its Transfer logs: the dev's share, the top wallets,
// wallets the dev handed tokens to, and wallets that bought in the launch block (bundles and snipers).
import { getAddress } from 'viem'
import { logs, rpc, POOL_MANAGER, DEAD } from './chain.js'

const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ZERO = '0x0000000000000000000000000000000000000000'
const who = (t) => getAddress('0x' + t.slice(26))
const pct = (x, total) => (total ? Number((x * 10000n) / total) / 100 : 0)

/** Holder picture of a token from its first block to now. `dev` is the creator, if known. */
export async function holders(token, fromBlock, toBlock, dev = null) {
  const list = await logs({ address: token, topics: [TRANSFER] }, fromBlock, toBlock)
  const bal = new Map()
  const firstIn = new Map() // wallet -> first block it received tokens
  const fromDev = new Set()
  let minted = 0n
  const add = (w, v) => bal.set(w, (bal.get(w) || 0n) + v)
  for (const l of list) {
    const f = who(l.topics[1]), t = who(l.topics[2]), v = BigInt(l.data)
    const block = Number(BigInt(l.blockNumber))
    if (f === ZERO) minted += v; else add(f, -v)
    add(t, v)
    if (!firstIn.has(t)) firstIn.set(t, block)
    if (dev && f === getAddress(dev) && t !== POOL_MANAGER) fromDev.add(t)
  }
  const burned = (bal.get(DEAD) || 0n) + (bal.get(ZERO) || 0n)
  const supply = minted - burned
  const skip = new Set([ZERO, DEAD, POOL_MANAGER])
  const dust = supply / 100000n // under 0.001% is noise
  const wallets = [...bal].filter(([w, v]) => v > dust && !skip.has(w)).sort((a, b) => (b[1] > a[1] ? 1 : -1))
  const launch = list.length ? Number(BigInt(list[0].blockNumber)) : fromBlock
  const early = wallets.filter(([w]) => firstIn.get(w) !== undefined && firstIn.get(w) <= launch + 1 && w !== (dev && getAddress(dev)))
  const sum = (arr) => arr.reduce((s, [, v]) => s + v, 0n)
  const devBal = dev ? bal.get(getAddress(dev)) || 0n : 0n
  const insiders = wallets.filter(([w]) => fromDev.has(w))
  const top = wallets.slice(0, 10)
  const codes = top.length ? await rpc(top.map(([w]) => ['eth_getCode', [w, 'latest']])) : []
  return {
    transfers: list.length,
    holders: wallets.length,
    supply: supply.toString(),
    inPool: pct(bal.get(POOL_MANAGER) || 0n, supply),
    dev: pct(devBal, supply),
    top10: pct(sum(wallets.slice(0, 10)), supply),
    launchBlockBuyers: early.length,
    launchBlockShare: pct(sum(early), supply),
    fromDev: insiders.length,
    fromDevShare: pct(sum(insiders), supply),
    top: top.map(([w, v], i) => ({ wallet: w, share: pct(v, supply), contract: !!codes[i] && codes[i] !== '0x', early: early.some(([e]) => e === w), fromDev: fromDev.has(w) })),
  }
}
