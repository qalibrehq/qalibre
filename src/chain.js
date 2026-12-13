// Robinhood Chain reads over plain JSON-RPC: every Uniswap v4 pool, Pons launches, token labels,
// balances and pool state. Batches stay small and retries back off, because the public RPC rate-limits.
import { encodeAbiParameters, encodeFunctionData, decodeFunctionResult, keccak256, getAddress, hexToString, toHex } from 'viem'

export const RPC_URL = process.env.RPC_URL || 'https://rpc.mainnet.chain.robinhood.com'
export const POOL_MANAGER = '0x8366a39CC670B4001A1121B8F6A443A643e40951'
export const PONS_FACTORY = '0x134216de473810945cd63d6c874e7a5c42e64ced'
export const ETH = '0x0000000000000000000000000000000000000000'
export const USDG = '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168'
export const DEAD = '0x000000000000000000000000000000000000dEaD'
// Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)
const INITIALIZE = '0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438'
// Pons factory Launch(address indexed token, address indexed creator, ...)
const LAUNCH = '0x842c5bda411a0e2bd89d5c6ff6127908991b5ace838b8ffea29341800846f331'
const POOLS_SLOT = 6n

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
/** One request, or a batch when given an array of [method, params]. Retries rate limits with backoff. */
export async function rpc(calls) {
  const batch = Array.isArray(calls[0])
  const body = (batch ? calls : [calls]).map(([method, params]) => ({ jsonrpc: '2.0', id: ++seq, method, params }))
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(RPC_URL, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'qalibre/0.1' }, body: JSON.stringify(batch ? body : body[0]), signal: AbortSignal.timeout(30000) }).catch(() => null)
    const limited = !res || res.status === 429 || res.status >= 500
    if (limited && attempt < 6) { await wait(1000 * 2 ** Math.min(attempt, 3)); continue }
    if (!res?.ok) throw new Error(`rpc ${res?.status ?? 'unreachable'}`)
    const out = await res.json()
    const list = Array.isArray(out) ? out.sort((a, b) => a.id - b.id) : [out]
    if (!batch && list[0].error) {
      if (/too many/i.test(list[0].error.message) && attempt < 6) { await wait(1000 * 2 ** Math.min(attempt, 3)); continue }
      throw new Error(list[0].error.message)
    }
    return batch ? list.map((r) => (r.error ? null : r.result)) : list[0].result
  }
}

const call = (to, abi, functionName, args = []) => ['eth_call', [{ to, data: encodeFunctionData({ abi, functionName, args }) }, 'latest']]
export const head = async () => Number(BigInt(await rpc(['eth_blockNumber', []])))

/** Logs in a range, halving the range whenever the RPC says it holds too many. */
async function logs(filter, from, to) {
  try {
    return await rpc(['eth_getLogs', [{ ...filter, fromBlock: toHex(from), toBlock: toHex(to) }]])
  } catch (e) {
    if (!/exceeds limit|narrow the block range|too many results/i.test(e.message) || to <= from) throw e
    const mid = Math.floor((from + to) / 2)
    return [...(await logs(filter, from, mid)), ...(await logs(filter, mid + 1, to))]
  }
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
