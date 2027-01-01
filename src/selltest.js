// Qali tries selling before it passes a token. In a simulation on the chain (eth_simulateV1: nothing is signed, sent or
// spent), a real holder hands some tokens to a fresh wallet, and that wallet hands them to the market the way every
// sale starts: tokens moving into the pool. A token that blocks that, or quietly keeps part of it, is caught here even
// when its code hides the switch under a name Qali has never seen.
import { getAddress, encodeFunctionData } from 'viem'
import { rpc, POOL_MANAGER } from './chain.js'

const ABI = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'transfer', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'token0', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
]
// A fresh wallet nobody owns: the simulation gives it tokens, it never exists on the chain.
const FRESH = '0x00000000000000000000000000000000000A11cE'
const data = (fn, args = []) => encodeFunctionData({ abi: ABI, functionName: fn, args })
const big = (r) => { try { return r && r !== '0x' ? BigInt(r) : 0n } catch { return 0n } }
const bps = (lost, of) => (of > 0n ? Number((lost * 10000n) / of) / 100 : 0)

/** What a simulated sale showed. Pure, so it can be tested without the chain.
 *  `steps` are the simulated calls in order: balance of the fresh wallet, the holder's transfer to it, its balance
 *  after, the market's balance, the fresh wallet's transfer to the market, the market's balance after. */
export function readSale(steps, amount) {
  const [, toFresh, freshAfter, marketBefore, toMarket, marketAfter] = steps
  const ok = (s) => s && s.status === '0x1' && (s.returnData === '0x' || big(s.returnData) !== 0n)
  if (!ok(toFresh)) return { tested: false } // the holder could not move tokens at all: nothing to conclude
  const got = big(freshAfter?.returnData)
  const walletTax = bps(amount - got, amount)
  if (!ok(toMarket)) return { tested: true, blocked: true, walletTax }
  const reached = big(marketAfter?.returnData) - big(marketBefore?.returnData)
  return { tested: true, blocked: false, walletTax, sellTax: bps(got - reached, got) }
}

/** Try selling `token` with one of the `holders` (wallets that hold it now). `pools` are v2 or v3 pools that hold it;
 *  the v4 pool manager is always tried. Returns the worst result across markets, or null when nothing could be tried. */
export async function sellTest(token, holders = [], pools = [], { overrides } = {}) {
  const t = getAddress(token)
  const wallets = holders.filter(Boolean).map((w) => getAddress(w))
  if (!wallets.length) return null
  const bal = await rpc(wallets.map((w) => ['eth_call', [{ to: t, data: data('balanceOf', [w]) }, 'latest', ...(overrides ? [overrides] : [])]]))
  const i = bal.findIndex((b) => big(b) > 0n)
  if (i < 0) return null
  const holder = wallets[i], amount = big(bal[i]) / 10n || big(bal[i])
  const markets = [POOL_MANAGER, ...pools.filter(Boolean).map((p) => getAddress(p))]
  let worst = null
  for (const m of markets) {
    const calls = [
      { to: t, data: data('balanceOf', [FRESH]) },
      { from: holder, to: t, data: data('transfer', [FRESH, amount]) },
      { to: t, data: data('balanceOf', [FRESH]) },
      { to: t, data: data('balanceOf', [m]) },
      { from: FRESH, to: t, data: data('transfer', [m, amount]) }, // more than it got if taxed: fixed below
      { to: t, data: data('balanceOf', [m]) },
    ]
    // The fresh wallet sends what it actually received. Its balance is only known after the first transfer, so the
    // simulation runs once to learn it, then again with the right amount.
    const first = await simulate(calls.slice(0, 3), overrides)
    if (!first) return worst
    const got = big(first[2]?.returnData)
    calls[4] = { from: FRESH, to: t, data: data('transfer', [m, got]) }
    const steps = await simulate(calls, overrides)
    if (!steps) return worst
    const r = readSale(steps, amount)
    if (!r.tested) continue
    r.market = m
    if (!worst || (r.blocked && !worst.blocked) || (!r.blocked && !worst.blocked && (r.sellTax || 0) > (worst.sellTax || 0))) worst = r
  }
  return worst
}

// `overrides` (state overrides) exist only for the tests, which put a made-up token on the chain for one simulation.
async function simulate(calls, overrides) {
  const out = await rpc(['eth_simulateV1', [{ blockStateCalls: [{ calls, ...(overrides ? { stateOverrides: overrides } : {}) }], validation: false }, 'latest']]).catch(() => null)
  return out?.[0]?.calls || null
}

/** Pools among some contract addresses: the ones that answer token0(). */
export async function poolsAmong(contracts = []) {
  if (!contracts.length) return []
  const out = await rpc(contracts.map((c) => ['eth_call', [{ to: c, data: data('token0') }, 'latest']])).catch(() => [])
  return contracts.filter((_, i) => out[i] && out[i] !== '0x')
}
