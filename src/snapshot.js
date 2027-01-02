// Who holds a token too busy to rebuild from its whole history (more than MAX_TRANSFERS transfers). Qali reads
// three things the chain can answer cheaply however big the token is:
//  - the builder's own transfers, in and out, across the whole life of the token (Transfer logs filtered by the
//    builder's address are small even on a token with millions of transfers), and the receipt of every transaction
//    in which tokens left the builder, to see whether that transaction was a swap;
//  - the wallets seen in the first and the latest stretch of transfers;
//  - today's balance of every one of those wallets (the RPC keeps current state).
// So "did the builder sell", the builder's share and the share of the wallets it handed tokens to are exact.
//
// First, though, Qali tries to read every balance exactly (exact()): it walks the whole Transfer history in windows,
// adding and subtracting as it goes and keeping only the running balances, never the logs themselves, so memory stays
// small however long the history is. The result is checked against totalSupply(); if they agree, the holder count and
// the top-ten share are exact. Only when the walk is too long, or the sums disagree (a token that moves balances
// without logging it), does Qali fall back to the wallets it sampled, and then the postcard says "at least" and the
// top-ten share is left out unless those wallets cover most of the supply.
import { getAddress, encodeFunctionData } from 'viem'
import { logs, rpc, isContract, POOL_MANAGER, DEAD } from './chain.js'

const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ZERO = '0x0000000000000000000000000000000000000000'
// Swap events of Uniswap v4 (the pool manager), v3 pools and v2 pairs. Tokens leaving the builder in a transaction
// that swapped are a sale. Tokens leaving it with no swap are a gift, a lock or liquidity.
export const SWAPS = new Set([
  '0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f',
  '0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67',
  '0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822',
])
const ABI = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'totalSupply', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'token0', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
]
const WINDOW = 20_000 // transfers read from each end of the history
const SPAN = 10_000_000 // blocks per log search for the builder's transfers
const MAX_WALLETS = 2_500
const pause = () => new Promise((r) => setTimeout(r, 250))
const MAX_RECEIPTS = 200
const who = (t) => getAddress('0x' + t.slice(26))
const topic = (a) => '0x' + a.toLowerCase().slice(2).padStart(64, '0')
const pct = (x, total) => (total ? Number((x * 10000n) / total) / 100 : 0)
const chunks = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n))

/** Transfers from one end of the history until at least `n` are in: forward from `from`, or backward from `to`. */
async function stretch(token, from, to, n, backward) {
  let out = []
  let size = 200_000
  let lo = backward ? Math.max(from, to - size) : from, hi = backward ? to : Math.min(to, from + size)
  while (out.length < n && lo <= hi) {
    const got = await logs({ address: token, topics: [TRANSFER] }, lo, hi)
    // concat, never push(...got): a busy token returns more logs in one search than a call can take as arguments.
    out = backward ? got.concat(out) : out.concat(got)
    if (got.length < n / 10) size *= 4 // a quiet stretch: take bigger steps
    else if (got.length > n) size = Math.max(1000, Math.floor(size / 8)) // a busy stretch: smaller steps from here
    if (backward) { if (lo <= from) break; hi = lo - 1; lo = Math.max(from, hi - size) }
    else { if (hi >= to) break; lo = hi + 1; hi = Math.min(to, lo + size) }
  }
  return out
}

/** Every transfer into or out of one wallet, searched across the whole range in spans the RPC accepts. */
async function walletTransfers(token, wallet, from, to) {
  const t = topic(wallet)
  let out = []
  for (let lo = from; lo <= to; lo += SPAN) {
    const hi = Math.min(to, lo + SPAN - 1)
    out = out.concat(await logs({ address: token, topics: [TRANSFER, t] }, lo, hi), await logs({ address: token, topics: [TRANSFER, null, t] }, lo, hi))
  }
  return out
}

export const MAX_EXACT = 3_000_000 // transfers walked before Qali falls back to a sample
const EXACT_MS = 360_000
/** Every balance, from a walk over the whole Transfer history that keeps only running totals. Also the wallets that
 *  received tokens in the launch block or the one after. Null when the walk would be too long. */
export async function exact(token, from, to, now = () => Date.now()) {
  const bal = new Map(), early = new Set(), started = now()
  let size = 500_000, seen = 0, launch = null
  for (let lo = from; lo <= to;) {
    const hi = Math.min(to, lo + size - 1)
    const got = await logs({ address: token, topics: [TRANSFER] }, lo, hi)
    for (const l of got) {
      const v = l.data && l.data !== '0x' ? BigInt(l.data.slice(0, 66)) : 0n
      const a = who(l.topics[1]), b = who(l.topics[2]), blk = Number(BigInt(l.blockNumber))
      launch ??= blk
      bal.set(a, (bal.get(a) || 0n) - v)
      bal.set(b, (bal.get(b) || 0n) + v)
      if (blk <= launch + 1) early.add(b)
    }
    seen += got.length
    // QALI_MAX_EXACT lets the replay tests force the sampled path on a recorded token.
    if (seen > (Number(process.env.QALI_MAX_EXACT) || MAX_EXACT) || now() - started > EXACT_MS) return null
    lo = hi + 1
    if (got.length < 2000) size = Math.min(size * 2, 20_000_000)
    else if (got.length > 8000) size = Math.max(1000, Math.floor(size / 2))
  }
  return { bal, early, transfers: seen }
}

/** Shares from exact balances, or null when they do not add up to the supply. Pure. */
export function fromExact(bal, supply) {
  let total = 0n
  for (const [w, v] of bal) { if (w === ZERO || w === DEAD) continue; if (v < 0n) return null; total += v }
  const gap = total > supply ? total - supply : supply - total
  return gap * 100n <= supply ? [...bal].filter(([w, v]) => v > 0n && w !== ZERO && w !== DEAD) : null
}

/** The builder sold when tokens left it in a transaction that swapped. Pure, so it can be tested without the chain. */
export function soldIn(outgoing, receipts) {
  const swapped = new Set()
  for (const r of receipts) if (r?.logs?.some((l) => SWAPS.has(l.topics?.[0]))) swapped.add(r.transactionHash)
  return outgoing.some((l) => swapped.has(l.transactionHash))
}

/** Holder picture of a busy token. Same fields as holders.js, plus `sampled: true`. Null when the supply is unreadable. */
export async function snapshot(token, fromBlock, toBlock, dev = null, curves = []) {
  const markets = new Set([POOL_MANAGER, ...curves.filter(Boolean).map((c) => getAddress(c))])
  const walk = await exact(token, fromBlock, toBlock).catch(() => null)
  const [first, last] = walk ? [[], []] : await Promise.all([stretch(token, fromBlock, toBlock, WINDOW, false), stretch(token, fromBlock, toBlock, WINDOW, true)])
  const builder = dev ? getAddress(dev) : null
  const mine = builder ? await walletTransfers(token, builder, fromBlock, toBlock) : []
  const outgoing = builder ? mine.filter((l) => who(l.topics[1]) === builder) : []
  const gifts = new Set(outgoing.map((l) => who(l.topics[2])).filter((w) => !markets.has(w) && w !== ZERO && w !== DEAD))

  const seen = new Set(gifts)
  for (const l of [...first, ...last]) for (const w of [who(l.topics[1]), who(l.topics[2])]) seen.add(w)
  for (const w of [ZERO, DEAD, ...markets]) seen.delete(w)
  if (builder) seen.delete(builder)
  const wallets = [...seen].slice(0, MAX_WALLETS)

  const bal = (w) => ['eth_call', [{ to: token, data: encodeFunctionData({ abi: ABI, functionName: 'balanceOf', args: [w] }) }, 'latest']]
  const big = (r) => { try { return r && r !== '0x' ? BigInt(r) : 0n } catch { return 0n } }
  const [supplyRaw, devRaw] = await rpc([['eth_call', [{ to: token, data: encodeFunctionData({ abi: ABI, functionName: 'totalSupply' }) }, 'latest']], builder ? bal(builder) : ['eth_blockNumber', []]])
  const burned = (await rpc([bal(DEAD), bal(ZERO)])).reduce((s, r) => s + big(r), 0n)
  const supply = big(supplyRaw) - burned
  if (supply <= 0n) return null
  const all = walk ? fromExact(walk.bal, supply) : null
  const balances = new Map()
  let inMarkets = 0n
  if (all) {
    for (const [w, v] of all) { if (markets.has(w)) inMarkets += v; else if (w !== builder) balances.set(w, v) }
  } else {
    // Small batches with a pause between them: the public RPC rate-limits big ones.
    for (const part of chunks(wallets, 25)) {
      const got = await rpc(part.map(bal))
      part.forEach((w, i) => balances.set(w, big(got[i])))
      await pause()
    }
    inMarkets = (await rpc([...markets].map(bal))).reduce((s, r) => s + big(r), 0n)
  }

  // Pools (v2 pairs, v3 pools) hold supply nobody owns: a contract that answers token0() is not a holder.
  const dust = supply / 100000n
  const held = [...balances].filter(([, v]) => v > dust).sort((a, b) => (b[1] > a[1] ? 1 : -1))
  const codes = await rpc(held.slice(0, 20).map(([w]) => ['eth_getCode', [w, 'latest']]))
  const contracts = held.slice(0, 20).filter((_, i) => isContract(codes[i])).map(([w]) => w)
  const t0 = contracts.length ? await rpc(contracts.map((c) => ['eth_call', [{ to: c, data: encodeFunctionData({ abi: ABI, functionName: 'token0' }) }, 'latest']])) : []
  const pools = new Set(contracts.filter((_, i) => t0[i] && t0[i] !== '0x'))
  const holders = held.filter(([w]) => !pools.has(w))
  const inPools = held.filter(([w]) => pools.has(w)).reduce((s, [, v]) => s + v, 0n)

  // Receipts of the builder's outgoing transactions, oldest first, to tell a sale from a gift or liquidity.
  const txs = [...new Set(outgoing.map((l) => l.transactionHash))].slice(0, MAX_RECEIPTS)
  const receipts = []
  for (const part of chunks(txs, 10)) { receipts.push(...(await rpc(part.map((h) => ['eth_getTransactionReceipt', [h]])))); await pause() }
  const devSold = builder ? soldIn(outgoing, receipts) : false

  const sum = (arr) => arr.reduce((s, [, v]) => s + v, 0n)
  const insiders = holders.filter(([w]) => gifts.has(w))
  const launch = first.length ? Number(BigInt(first[0].blockNumber)) : fromBlock
  const early = all ? walk.early : new Set(first.filter((l) => Number(BigInt(l.blockNumber)) <= launch + 1).map((l) => who(l.topics[2])))
  const earlyHeld = holders.filter(([w]) => early.has(w) && w !== builder)
  const top = holders.slice(0, 10)
  const covered = pct(sum(held) + inMarkets + big(devRaw) * (builder ? 1n : 0n), supply)
  return {
    // Exact when every balance was walked and added up to the supply; otherwise the count is a floor.
    sampled: all ? undefined : true,
    // Trade counts need the whole history, so they stay unknown (undefined, never a misleading 0 or null).
    trades: { devSold },
    holders: holders.length,
    supply: supply.toString(),
    inPool: pct(inMarkets + inPools, supply),
    dev: pct(big(devRaw) * (builder ? 1n : 0n), supply),
    locked: 0,
    // From a sample, the top-ten share means something only when the wallets Qali saw hold most of the supply.
    top10: all || covered >= 80 ? pct(sum(top), supply) : undefined,
    // Otherwise the sampled top ten is only a floor: the real ten hold at least this much.
    top10Floor: pct(sum(top), supply),
    covered,
    launchBlockBuyers: earlyHeld.length,
    launchBlockShare: pct(sum(earlyHeld), supply),
    fromDev: insiders.length,
    fromDevShare: pct(sum(insiders), supply),
    top: top.map(([w, v]) => ({ wallet: w, share: pct(v, supply), contract: contracts.includes(w), early: early.has(w), fromDev: gifts.has(w) })),
  }
}
