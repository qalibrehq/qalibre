// Robinhood Chain reads over plain JSON-RPC: every Uniswap v4 pool, Pons launches, token labels,
// balances and pool state. Batches stay small and retries back off, because the public RPC rate-limits.
import { AsyncLocalStorage } from 'node:async_hooks'
import { encodeAbiParameters, encodeFunctionData, decodeFunctionResult, keccak256, getAddress, hexToString, toHex } from 'viem'

const PUBLIC_RPC = 'https://rpc.mainnet.chain.robinhood.com'
export const RPC_URL = process.env.RPC_URL || PUBLIC_RPC
/** Wide log searches stay on the public RPC: hosted plans cap eth_getLogs ranges far below what rebuilding past state needs. */
const LOGS_URL = process.env.LOGS_RPC_URL || PUBLIC_RPC
export const POOL_MANAGER = '0x8366a39CC670B4001A1121B8F6A443A643e40951'
export const PONS_FACTORY = '0x134216de473810945cd63d6c874e7a5c42e64ced'
export const ETH = '0x0000000000000000000000000000000000000000'
export const USDG = '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168'
export const DEAD = '0x000000000000000000000000000000000000dEaD'
// Code at an address means a contract, except a person's wallet upgraded to a smart wallet (EIP-7702):
// its code is only a 23-byte pointer, 0xef0100 and an address, and a person still holds its key.
export const isContract = (code) => !!code && code !== '0x' && !/^0xef0100/i.test(code)
// Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)
const INITIALIZE = '0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438'
// Pons factory Launch(address indexed token, address indexed creator, ...)
const LAUNCH = '0x842c5bda411a0e2bd89d5c6ff6127908991b5ace838b8ffea29341800846f331'
const POOLS_SLOT = 6n
// Moona, a launchpad on Robinhood Chain. Each launch gets its own bonding curve, which holds the supply that is not
// sold yet; the factory logs Launched(address indexed curve, address indexed token, address indexed creator, ...).
export const MOONA_FACTORY = '0x16d42eCaaA8E9eB675c3055DA932BDFE7e4a46A0'
export const MOONA_START = 148705948 // 29 Dec 2026: Moona's launches before this were their own tests
const MOONA_LAUNCH = '0x496857090568b5920edfdb8699a24fdb498e1907ae4db296e31a5e8be7e41d0c'

const ERC20 = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'totalSupply', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'name', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'owner', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
]
const EXTSLOAD = [{ type: 'function', name: 'extsload', stateMutability: 'view', inputs: [{ type: 'bytes32' }], outputs: [{ type: 'bytes32' }] }]
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

let seq = 0
let privateRestUntil = 0
// A paid lane: work run inside onLane() reads through a paid RPC ({ url, spend(cu) }), each request charged first
// at Alchemy's rate (rounded up). Once spend() says no, or the paid RPC refuses, reads go back to the usual RPC.
const lane = new AsyncLocalStorage()
export const onLane = (l, fn) => (l ? lane.run(l, fn) : fn())
// A rescue lane: when the public RPC is down or keeps turning a read away, that read goes through the paid one
// instead (within its spending cap), so an outage there doesn't stop Qali. Set by scout.js.
let rescue = null
export const setRescue = (fn) => { rescue = fn }
// A lane can be kept to some methods (`only`), so cheap searches use it and wide batches of balance reads do not.
const fits = (l, calls) => !l.only || (Array.isArray(calls[0]) ? calls : [calls]).every(([m]) => l.only.includes(m))
// What an RPC says when a log search holds too much: the search is halved (logs()) and stays where it is.
const TOO_WIDE = /exceed|narrow the block range|too many results|block range|response size/i
const CU = { eth_getLogs: 75, eth_call: 26, eth_simulateV1: 150, eth_getCode: 26, eth_getBalance: 20, eth_getTransactionReceipt: 20, eth_getStorageAt: 20, eth_blockNumber: 10 }
const cost = (calls) => (Array.isArray(calls[0]) ? calls : [calls]).reduce((s, [m]) => s + (CU[m] || 50), 0)
/** One request, or a batch when given an array of [method, params]. Retries rate limits with backoff. */
export async function rpc(calls, url = RPC_URL, paid = true) {
  const batch = Array.isArray(calls[0])
  const l = paid && lane.getStore()
  if (l && (url === RPC_URL || url === LOGS_URL) && Date.now() >= privateRestUntil && fits(l, calls) && l.spend(cost(calls))) url = l.url
  const body = (batch ? calls : [calls]).map(([method, params]) => ({ jsonrpc: '2.0', id: ++seq, method, params }))
  // A wide log search or a simulation can take a while on any RPC; a quick read that takes long means trouble.
  const searches = body.some((b) => b.method === 'eth_getLogs' || b.method === 'eth_simulateV1')
  if (url !== PUBLIC_RPC && Date.now() < privateRestUntil) url = PUBLIC_RPC
  let rescued = false
  for (let attempt = 0; ; attempt++) {
    // The timer covers waiting for the answer to start, not reading it: on a small server a big answer takes a while
    // to parse, and aborting it only makes Qali download it again. A stalled body still gives up after two minutes.
    const ac = new AbortController()
    let timer = setTimeout(() => ac.abort(), url === PUBLIC_RPC || searches ? 30000 : 8000)
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'qalibre/0.1' }, body: JSON.stringify(batch ? body : body[0]), signal: ac.signal })
      .then((r) => { clearTimeout(timer); timer = setTimeout(() => ac.abort(), 120_000); return r })
      .catch(() => { clearTimeout(timer); return null })
    // A private RPC that is briefly over its rate waits a moment and tries again. One that is down, slow, out of
    // allowance or refusing its key hands over to the public one, and rests for five minutes.
    if (url !== PUBLIC_RPC && res?.status === 429 && attempt < 3) { await wait(500 * 2 ** attempt); continue }
    // Alchemy answers a log search that holds too much with a 400: that search is halved (logs()), not a broken RPC.
    if (url !== PUBLIC_RPC && res?.status === 400 && !batch) {
      const msg = await res.clone().json().then((j) => j?.error?.message || '').catch(() => '')
      if (TOO_WIDE.test(msg)) throw new Error(msg)
    }
    if (url !== PUBLIC_RPC && !res?.ok) { privateRestUntil = Date.now() + (res?.status === 429 || !res ? 30_000 : 5 * 60_000); url = PUBLIC_RPC; continue }
    const limited = !res || res.status === 429 || res.status >= 500
    if (limited && paid && attempt >= 1 && !rescued && url === PUBLIC_RPC && Date.now() >= privateRestUntil) {
      const r = rescue?.()
      if (r && r.spend(cost(calls))) { rescued = true; url = r.url; continue }
    }
    if (limited && attempt < 6) { await wait(1000 * 2 ** Math.min(attempt, 3)); continue }
    if (!res?.ok) throw new Error(`rpc ${res?.status ?? 'unreachable'}`)
    const out = await res.json().finally(() => clearTimeout(timer))
    const list = Array.isArray(out) ? out.sort((a, b) => a.id - b.id) : [out]
    // A private RPC can answer 200 and still refuse items (throughput caps, a batch too big, a method it lacks).
    // Anything other than a contract revert goes to the public RPC, which is what Qali reads locally.
    const refused = url !== PUBLIC_RPC && (list.length !== body.length || list.some((r) => r?.error && !/revert/i.test(r.error.message || '') && r.error.code !== 3))
    // A log search that is too wide for the private RPC is halved there (logs()), not sent to the public one.
    if (url !== PUBLIC_RPC && !batch && list[0]?.error && TOO_WIDE.test(list[0].error.message || '')) throw new Error(list[0].error.message)
    if (refused) {
      console.log('private rpc refused, using public:', (list.find((r) => r?.error)?.error?.message || 'short batch').slice(0, 120))
      return rpc(calls, PUBLIC_RPC, false)
    }
    if (!batch && list[0].error) {
      if (/too many/i.test(list[0].error.message) && attempt < 6) { await wait(1000 * 2 ** Math.min(attempt, 3)); continue }
      throw new Error(list[0].error.message)
    }
    return batch ? list.map((r) => (r.error ? null : r.result)) : list[0].result
  }
}

const call = (to, abi, functionName, args = []) => ['eth_call', [{ to, data: encodeFunctionData({ abi, functionName, args }) }, 'latest']]
/** A wallet's balance of a token, in its smallest unit. */
export async function balanceOf(token, holder) {
  const raw = await rpc(call(token, ERC20, 'balanceOf', [holder]))
  return BigInt(decodeFunctionResult({ abi: ERC20, functionName: 'balanceOf', data: raw }))
}
export const head = async () => Number(BigInt(await rpc(['eth_blockNumber', []])))

/** Logs in a range, halving the range whenever the RPC says it holds too many. With a `budget` ({ left: n }),
 *  reading stops with TOO_MANY_LOGS once more than n logs came back, so one huge token cannot fill the memory. */
export async function logs(filter, from, to, budget = null) {
  let got
  try {
    got = await slot(() => rpc(['eth_getLogs', [{ ...filter, fromBlock: toHex(from), toBlock: toHex(to) }]], LOGS_URL))
  } catch (e) {
    if (e.message === TOO_MANY || !(/exceeds limit|narrow the block range|too many results/i.test(e.message) || TOO_WIDE.test(e.message)) || to <= from) throw e
    // Both halves at once (the order of the result is kept): a busy token's history is read in parallel.
    const mid = Math.floor((from + to) / 2)
    const [a, b] = await Promise.all([logs(filter, from, mid, budget), logs(filter, mid + 1, to, budget)])
    return a.concat(b)
  }
  if (budget && (budget.left -= got.length) < 0) throw new Error(TOO_MANY)
  return got
}
export const TOO_MANY = 'TOO_MANY_LOGS'

/** Which of the biggest balances belong to nobody in particular: a pool (answers token0()), or a contract built
 *  for this very token, like a staking vault (answers token() with the token's address). Neither is a holder. */
export async function sortOut(token, wallets, n = 30) {
  const cand = wallets.slice(0, n).map(([w]) => w)
  const codes = cand.length ? await rpc(cand.map((w) => ['eth_getCode', [w, 'latest']])) : []
  const code = new Map(cand.map((w, i) => [w, codes[i]]))
  const cons = cand.filter((w) => isContract(code.get(w)))
  const got = cons.length ? await rpc(cons.flatMap((c) => [['eth_call', [{ to: c, data: '0x0dfe1681' }, 'latest']], ['eth_call', [{ to: c, data: '0xfc0c546a' }, 'latest']]])) : []
  const word = (r) => (r && r.length >= 66 ? '0x' + r.slice(26, 66).toLowerCase() : null)
  const pools = new Set(), vaults = new Set()
  cons.forEach((c, i) => { if (word(got[2 * i])) pools.add(c); else if (word(got[2 * i + 1]) === token.toLowerCase()) vaults.add(c) })
  return { pools, vaults, contract: (w) => isContract(code.get(w)) }
}
// At most SEARCHES log searches in flight across the process, so parallel reads never flood an RPC.
// QALI_SEARCHES lowers it on a small server, where many big answers at once run out of CPU and memory.
const SEARCHES = Number(process.env.QALI_SEARCHES) || (process.env.RENDER ? 4 : 16)
let inFlight = 0
const queue = []
async function slot(fn) {
  if (inFlight >= SEARCHES) await new Promise((r) => queue.push(r))
  inFlight++
  try { return await fn() } finally { inFlight--; queue.shift()?.() }
}

const parsePool = (l) => ({
    id: l.topics[1],
    c0: getAddress('0x' + l.topics[2].slice(26)),
    c1: getAddress('0x' + l.topics[3].slice(26)),
    fee: Number(BigInt('0x' + l.data.slice(2, 66))),
    spacing: Number(BigInt.asIntN(24, BigInt('0x' + l.data.slice(66, 130)))),
    hooks: getAddress('0x' + l.data.slice(130 + 24, 194)),
    block: Number(BigInt(l.blockNumber)),
})

/** Every v4 pool initialized in the range. */
export const pools = async (from, to) => (await logs({ address: POOL_MANAGER, topics: [INITIALIZE] }, from, to)).map(parsePool)

/** Every v4 pool that holds one token, searched across the whole chain (currency is an indexed topic, so this is cheap). */
export async function poolsOf(token, top) {
  const t = '0x' + token.toLowerCase().slice(2).padStart(64, '0')
  const out = []
  for (let lo = 0; lo <= top; lo += 10_000_000) {
    const hi = Math.min(lo + 9_999_999, top)
    for (const topics of [[INITIALIZE, null, t], [INITIALIZE, null, null, t]]) out.push(...(await logs({ address: POOL_MANAGER, topics }, lo, hi)).map(parsePool))
  }
  return out
}

/** Pons launches in the range: the token and the wallet that created it. */
export async function launches(from, to) {
  return (await logs({ address: PONS_FACTORY, topics: [LAUNCH] }, from, to)).map((l) => ({
    token: getAddress('0x' + l.topics[1].slice(26)),
    creator: getAddress('0x' + l.topics[2].slice(26)),
    block: Number(BigInt(l.blockNumber)),
  }))
}

/** Moona launches in the range: the token, the wallet that created it, and the curve that sells it. */
export async function moonaLaunches(from, to) {
  return (await logs({ address: MOONA_FACTORY, topics: [MOONA_LAUNCH] }, from, to)).map((l) => ({
    curve: getAddress('0x' + l.topics[1].slice(26)),
    token: getAddress('0x' + l.topics[2].slice(26)),
    creator: getAddress('0x' + l.topics[3].slice(26)),
    block: Number(BigInt(l.blockNumber)),
  }))
}

const decodeStr = (hex, fn) => {
  if (!hex || hex === '0x') return ''
  try { return decodeFunctionResult({ abi: ERC20, functionName: fn, data: hex }) } catch {
    try { return hexToString(hex.slice(0, 66), { size: 32 }).replace(/\0/g, '') } catch { return '' }
  }
}

/** Symbol, name and owner for many tokens, 12 tokens per batch request. */
export async function labels(tokens) {
  const out = []
  for (let i = 0; i < tokens.length; i += 12) {
    if (i) await wait(300)
    const part = tokens.slice(i, i + 12)
    const res = await rpc(part.flatMap((t) => [call(t, ERC20, 'symbol'), call(t, ERC20, 'name'), call(t, ERC20, 'owner')]))
    part.forEach((t, j) => {
      const owner = res[3 * j + 2] && res[3 * j + 2].length === 66 ? getAddress('0x' + res[3 * j + 2].slice(26)) : null
      out.push({ token: t, symbol: decodeStr(res[3 * j], 'symbol').slice(0, 32), name: decodeStr(res[3 * j + 1], 'name').slice(0, 64), owner: owner && !/^0x0{36}(0{4}|dead)$/i.test(owner) ? owner : null })
    })
  }
  return out
}

const stateSlot = (id) => BigInt(keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'uint256' }], [id, POOLS_SLOT])))
const extsload = (slot) => call(POOL_MANAGER, EXTSLOAD, 'extsload', [toHex(slot, { size: 32 })])

/** Current sqrt price and liquidity of many pools in one batch. */
export async function poolStates(ids) {
  if (!ids.length) return []
  const res = await rpc(ids.flatMap((id) => { const s = stateSlot(id); return [extsload(s), extsload(s + 3n)] }))
  return ids.map((id, i) => ({
    id,
    sqrt: res[2 * i] ? (BigInt(res[2 * i]) & ((1n << 160n) - 1n)).toString() : '0',
    liq: res[2 * i + 1] ? (BigInt(res[2 * i + 1]) & ((1n << 128n) - 1n)).toString() : '0',
  }))
}

/** Everything a receipt or an alarm needs about one token, in one batch. */
export async function snapshot(token, creator, pool) {
  const s = pool ? stateSlot(pool) : null
  const res = await rpc([
    ['eth_blockNumber', []],
    call(token, ERC20, 'totalSupply'),
    call(token, ERC20, 'balanceOf', [creator || DEAD]),
    call(token, ERC20, 'balanceOf', [DEAD]),
    ...(s !== null ? [extsload(s), extsload(s + 3n)] : []),
  ])
  if (!res[0] || !res[1]) throw new Error('chain read failed')
  return {
    block: Number(BigInt(res[0])),
    supply: BigInt(res[1]).toString(),
    dev: creator && res[2] ? BigInt(res[2]).toString() : '0',
    dead: res[3] ? BigInt(res[3]).toString() : '0',
    sqrt: res[4] ? (BigInt(res[4]) & ((1n << 160n) - 1n)).toString() : '0',
    liq: res[5] ? (BigInt(res[5]) & ((1n << 128n) - 1n)).toString() : '0',
  }
}

// ---- the past -----------------------------------------------------------------
// The public node keeps state for only the last few thousand blocks, but it keeps every log forever.
// So the state at an older block is rebuilt from logs: balances are today's minus every transfer since,
// and the price is the one the pool's last swap left behind.
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const SWAP = keccak256(toHex('Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)'))
const ZERO = '0x0000000000000000000000000000000000000000'
const topic = (a) => '0x' + a.toLowerCase().slice(2).padStart(64, '0')
const word = (data, i) => BigInt('0x' + data.slice(2 + 64 * i, 66 + 64 * i))

/** The last block at or before a unix time. Narrows in batched rounds of 16 blocks, so a search
 *  across the whole chain takes a handful of requests rather than thirty in a row. */
export async function blockAt(ts) {
  const stamps = async (ns) => (await rpc(ns.map((n) => ['eth_getBlockByNumber', [toHex(n), false]]))).map((b) => Number(BigInt(b.timestamp)))
  let hi = await head()
  const [tHi, tBack] = await stamps([hi, hi - 100_000])
  if (ts >= tHi) return hi
  let lo = 0
  // Start from a guess based on the recent block rate, then bracket it.
  const guess = Math.max(0, Math.floor(hi - (tHi - ts) * (100_000 / Math.max(1, tHi - tBack))))
  const pads = [2_000, 50_000, 1_000_000]
  const edges = await stamps(pads.flatMap((pad) => [Math.max(0, guess - pad), Math.min(hi, guess + pad)]))
  const k = pads.findIndex((_, i) => edges[2 * i] <= ts && edges[2 * i + 1] > ts)
  if (k >= 0) [lo, hi] = [Math.max(0, guess - pads[k]), Math.min(hi, guess + pads[k])]
  while (hi - lo > 1) {
    const step = Math.max(1, Math.ceil((hi - lo) / 16))
    const points = []
    for (let n = lo + step; n < hi; n += step) points.push(n)
    if (!points.length) break
    const t = await stamps(points)
    let nlo = lo, nhi = hi
    points.forEach((n, i) => { if (t[i] <= ts) nlo = n; else if (n < nhi) nhi = n })
    for (let i = 0; i < points.length; i++) if (t[i] > ts) { nhi = points[i]; break }
    ;[lo, hi] = [nlo, nhi]
  }
  return lo
}

const sum = (list) => list.reduce((s, l) => s + BigInt(l.data === '0x' ? 0 : l.data), 0n)

/** Price and liquidity a pool had at a block: what its last swap at or before the block left behind. */
async function poolAt(pool, poolBlock, block) {
  for (let size = 20_000, to = block; to >= poolBlock; size *= 4) {
    const from = Math.max(poolBlock, to - size + 1)
    const found = await logs({ address: POOL_MANAGER, topics: [SWAP, pool] }, from, to)
    if (found.length) {
      const l = found[found.length - 1]
      return { sqrt: (word(l.data, 2) & ((1n << 160n) - 1n)).toString(), liq: (word(l.data, 3) & ((1n << 128n) - 1n)).toString() }
    }
    to = from - 1
  }
  if (block < poolBlock) return { sqrt: '0', liq: '0' }
  // No swap yet: the price the pool opened at.
  const [init] = await logs({ address: POOL_MANAGER, topics: [INITIALIZE, pool] }, poolBlock, poolBlock)
  return { sqrt: init ? (word(init.data, 3) & ((1n << 160n) - 1n)).toString() : '0', liq: '0' }
}

/** The same fields as snapshot(), as they stood at an earlier block. `now` is a fresh snapshot. */
export async function stateAt(token, creator, pool, poolBlock, block, now) {
  if (block >= now.block - 64) return now
  const from = block + 1, to = now.block
  const flow = (fromAddr, toAddr) => logs({ address: token, topics: [TRANSFER, fromAddr ? topic(fromAddr) : null, toAddr ? topic(toAddr) : null] }, from, to).then(sum)
  const [devOut, devIn, deadIn, deadOut, minted, burned, p] = await Promise.all([
    creator ? flow(creator, null) : 0n,
    creator ? flow(null, creator) : 0n,
    flow(null, DEAD),
    flow(DEAD, null),
    flow(ZERO, null),
    flow(null, ZERO),
    pool ? poolAt(pool, poolBlock, block) : { sqrt: '0', liq: '0' },
  ])
  return {
    block,
    supply: (BigInt(now.supply) - minted + burned).toString(),
    dev: creator ? (BigInt(now.dev) + devOut - devIn).toString() : '0',
    dead: (BigInt(now.dead) - deadIn + deadOut).toString(),
    sqrt: p.sqrt,
    liq: p.liq,
  }
}
