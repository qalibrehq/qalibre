// Who can pull the money out of a token's market. Every Uniswap v4 position is added and removed with a
// ModifyLiquidity log, which the chain keeps forever, so Qali adds up every position still open in the token's main
// pool. A position opened through Uniswap's position manager belongs to whoever holds its position NFT, and that wallet
// can take it out whenever it likes. A position held by any other contract (a launchpad, a hook, a locker) is not in
// one wallet's hands. So the facts are: how much of the main pool one wallet could pull, whether that wallet is the
// builder, and whether the builder already took liquidity out.
import { getAddress, keccak256, toHex, encodeFunctionData } from 'viem'
import { rpc, logs, isContract, poolsOf, poolStates, POOL_MANAGER, ETH, USDG } from './chain.js'

export const POSITION_MANAGER = '0x58daec3116aae6d93017baaea7749052e8a04fa7'
const MODIFY = keccak256(toHex('ModifyLiquidity(bytes32,address,int24,int24,int256,bytes32)'))
const OWNER_OF = [{ type: 'function', name: 'ownerOf', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'address' }] }]
const MAX_EVENTS = 20_000
const pause = () => new Promise((r) => setTimeout(r, 200))
const chunks = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n))
const int = (data, i) => BigInt.asIntN(256, BigInt('0x' + data.slice(2 + 64 * i, 66 + 64 * i)))
const pct = (x, total) => (total > 0n ? Number((x * 10000n) / total) / 100 : 0)

/** Positions from a pool's ModifyLiquidity logs: liquidity still open, the most it ever held, what was taken out,
 *  and the transaction that last took some out. Pure, so it can be tested. */
export function positions(events) {
  const open = new Map()
  for (const l of events) {
    const sender = getAddress('0x' + l.topics[2].slice(26))
    const lo = int(l.data, 0), hi = int(l.data, 1), delta = int(l.data, 2), salt = '0x' + l.data.slice(2 + 192, 2 + 256)
    const key = `${sender}:${lo}:${hi}:${salt}`
    const p = open.get(key) || { sender, salt, liquidity: 0n, peak: 0n, removed: 0n, lastOut: null }
    p.liquidity += delta
    if (p.liquidity > p.peak) p.peak = p.liquidity
    if (delta < 0n) { p.removed -= delta; p.lastOut = l.transactionHash }
    open.set(key, p)
  }
  return [...open.values()]
}

/** Sum the open and removed liquidity per owner. `owners` maps a position's key (sender:salt) to who controls it. */
export function byOwner(list, ownerOf) {
  const out = new Map()
  for (const p of list) {
    const who = ownerOf(p)
    const o = out.get(who) || { open: 0n, peak: 0n, removed: 0n }
    o.open += p.liquidity > 0n ? p.liquidity : 0n
    o.peak += p.peak
    o.removed += p.removed
    out.set(who, o)
  }
  return out
}

/** The token's main pool: paired with ETH or USDG, with the most liquidity in range right now. */
async function mainPool(token, top) {
  const t = getAddress(token)
  const all = (await poolsOf(t, top)).filter((p) => [ETH, USDG].includes(p.c0 === t ? p.c1 : p.c0))
  if (!all.length) return null
  const states = []
  for (const part of chunks(all.map((p) => p.id), 15)) { states.push(...(await poolStates(part))); await pause() }
  const liq = new Map(states.map((s) => [s.id, BigInt(s.liq)]))
  // ETH pools first: the chain's trading is mostly against ETH, and liquidity units only compare within one pair.
  const rank = (p) => (p.c0 === ETH || p.c1 === ETH ? 1n << 200n : 0n) + (liq.get(p.id) || 0n)
  return all.sort((a, b) => (rank(b) > rank(a) ? 1 : -1))[0]
}

/** Liquidity facts for a token, or null when it has no ETH or USDG pool Qali can read. */
export async function liquidity(token, top, builder = null) {
  const pool = await mainPool(token, top)
  if (!pool) return null
  const events = await logs({ address: POOL_MANAGER, topics: [MODIFY, pool.id] }, pool.block, top, { left: MAX_EVENTS })
  const list = positions(events)
  // Position NFTs: ask the position manager who holds each one (the salt is the NFT's id).
  const viaPM = list.filter((p) => p.sender.toLowerCase() === POSITION_MANAGER && p.liquidity > 0n)
  const nftOwner = new Map()
  for (const part of chunks(viaPM, 25)) {
    const got = await rpc(part.map((p) => ['eth_call', [{ to: POSITION_MANAGER, data: encodeFunctionData({ abi: OWNER_OF, functionName: 'ownerOf', args: [BigInt(p.salt)] }) }, 'latest']]))
    part.forEach((p, i) => { if (got[i] && got[i].length >= 66) nftOwner.set(p.salt, getAddress('0x' + got[i].slice(26, 66))) })
  }
  const dev = builder ? getAddress(builder) : null
  // A closed position's NFT is usually burned, so it is credited to the wallet that sent the transaction that emptied it.
  const closed = list.filter((p) => p.sender.toLowerCase() === POSITION_MANAGER && p.liquidity <= 0n && p.lastOut).slice(0, 60)
  const closer = new Map()
  for (const part of chunks(closed, 20)) {
    const got = await rpc(part.map((p) => ['eth_getTransactionByHash', [p.lastOut]]))
    part.forEach((p, i) => { if (got[i]?.from) closer.set(p.salt, getAddress(got[i].from)) })
  }
  const ownerOf = (p) => (p.sender.toLowerCase() === POSITION_MANAGER ? nftOwner.get(p.salt) || closer.get(p.salt) || 'unknown:' + p.salt : p.sender)
  const owners = byOwner(list, ownerOf)
  const total = [...owners.values()].reduce((s, o) => s + o.open, 0n)
  if (total <= 0n) return { pool: pool.id, empty: true }
  // Which owners are people's wallets (no code, or a smart-wallet pointer): those can pull whenever they like.
  const named = [...owners.keys()].filter((w) => w.startsWith('0x'))
  const codes = await rpc(named.map((w) => ['eth_getCode', [w, 'latest']]))
  const wallet = new Set(named.filter((_, i) => codes[i] && !isContract(codes[i])))
  const wallets = [...owners].filter(([w]) => wallet.has(w)).sort((a, b) => (b[1].open > a[1].open ? 1 : -1))
  const top1 = wallets[0]
  const mine = dev ? owners.get(dev) : null
  return {
    pool: pool.id,
    walletShare: top1 ? pct(top1[1].open, total) : 0, // the most one wallet could pull from the main pool
    walletIsBuilder: !!(top1 && dev && top1[0] === dev),
    builderShare: mine ? pct(mine.open, total) : 0,
    // Of all the liquidity the builder ever put in, how much it has taken back out.
    builderPulled: mine && mine.peak > 0n ? Math.min(100, pct(mine.removed, mine.peak)) : 0,
    holders: wallets.slice(0, 3).map(([w, o]) => ({ wallet: w, share: pct(o.open, total) })),
    contracts: [...owners].filter(([w]) => w.startsWith('0x') && !wallet.has(w)).sort((a, b) => (b[1].open > a[1].open ? 1 : -1)).slice(0, 3).map(([w, o]) => ({ contract: w, share: pct(o.open, total) })),
    inContracts: pct([...owners].filter(([w]) => w.startsWith('0x') && !wallet.has(w)).reduce((s, [, o]) => s + o.open, 0n), total),
  }
}
