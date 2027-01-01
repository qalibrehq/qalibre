// Who paid for the builder's wallet. A wallet starts with nothing, so someone sent it the ETH for its first
// transaction, and plain ETH payments leave no log on the chain. The public RPC keeps no old state, so this one
// check reads an archive RPC (ARCHIVE_RPC_URL, an Alchemy app), under a hard spending cap kept in the database:
// a lifetime budget and a daily one, in Alchemy compute units. Past either cap the check is skipped, never guessed.
import { getAddress } from 'viem'
import { rpc, isContract } from './chain.js'

const URL_ = () => process.env.ARCHIVE_RPC_URL || null
export const LIFETIME_CU = Number(process.env.ARCHIVE_CU_LIFETIME || 60_000_000) // about $27 at Alchemy's rate
export const DAILY_CU = Number(process.env.ARCHIVE_CU_DAILY || 1_500_000) // about $0.67 a day
// What Alchemy charges per call, rounded up so the cap is never passed by accident.
const COST = { alchemy_getAssetTransfers: 150, eth_getBalance: 25, eth_getTransactionCount: 30, eth_getBlockByNumber: 25, eth_getCode: 25, eth_getTransactionByHash: 25 }

/** A budget kept in the database. `spend(cu)` is false once the day's or the lifetime's budget would be passed. */
export function budget(db, now = () => Date.now()) {
  const day = () => 'archive_cu_' + new Date(now()).toISOString().slice(0, 10)
  return {
    spend(cu) {
      const total = Number(db.meta('archive_cu_total') || 0), today = Number(db.meta(day()) || 0)
      if (total + cu > LIFETIME_CU || today + cu > DAILY_CU) return false
      db.meta('archive_cu_total', String(total + cu))
      db.meta(day(), String(today + cu))
      return true
    },
    used: () => ({ total: Number(db.meta('archive_cu_total') || 0), today: Number(db.meta(day()) || 0), lifetime: LIFETIME_CU, daily: DAILY_CU }),
  }
}

/** A paid lane for a visit's sale test and liquidity reads (chain.js onLane), on the same budget. It stops a
 *  little before the daily cap, so the funding trail, the one check with no free route, always has room. */
export const RESERVE_CU = 30_000
export function paidLane(db, only = null) {
  const url = URL_()
  if (!url) return null
  const b = budget(db)
  return { url, only, spend: (cu) => { const u = b.used(); return u.today + cu <= DAILY_CU - RESERVE_CU && u.total + cu <= LIFETIME_CU - RESERVE_CU && b.spend(cu) } }
}

async function call(b, method, params) {
  const url = URL_()
  if (!url) throw new Error('NO_ARCHIVE')
  if (!b.spend(COST[method] || 50)) throw new Error('ARCHIVE_BUDGET')
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error('archive ' + r.status)
  const j = await r.json()
  if (j.error) throw new Error(j.error.message || 'archive error')
  return j.result
}

// What a paying contract is, read from the contract itself on the public RPC (free, no archive budget).
// Across: every Across bridge contract (a SpokePool) answers depositQuoteTimeBuffer() and numberOfDeposits().
// Anything Qali cannot name stays unnamed: the postcard says "a contract", never a guess.
const ACROSS = ['0x57f6dcb8', '0xa1244c67'] // depositQuoteTimeBuffer(), numberOfDeposits()
export async function nameOf(address) {
  const out = await rpc(ACROSS.map((data) => ['eth_call', [{ to: address, data }, 'latest']])).catch(() => null)
  if (out && out.every((r) => typeof r === 'string' && r.length === 66 && BigInt(r) > 0n && BigInt(r) < 2n ** 32n)) return 'Across'
  return null
}

/** The first ETH a wallet ever received: from whom, and in which block. Null when it cannot be read within budget. */
export async function funder(b, wallet) {
  const w = getAddress(wallet)
  const got = await call(b, 'alchemy_getAssetTransfers', [{ toAddress: w, category: ['external', 'internal'], order: 'asc', maxCount: '0x5', fromBlock: '0x0', withMetadata: false, excludeZeroValue: true }])
  const first = got?.transfers?.find((t) => t.from && Number(t.value || 0) > 0)
  if (!first) return null
  const from = getAddress(first.from)
  const code = await call(b, 'eth_getCode', [from, 'latest'])
  const contract = isContract(code) // a smart wallet (EIP-7702) is still a person's wallet
  return { funder: from, block: Number(BigInt(first.blockNum)), eth: Number(first.value), contract, via: contract ? await nameOf(from) : null }
}

/** Funding facts for a builder: the funder, and the funder's own record (from `record`, the same one builders get). */
export async function fundingTrail(db, builder, record) {
  if (!URL_() || !builder) return null
  const b = budget(db)
  const f = await funder(b, builder)
  if (!f) return null
  const r = f.contract ? null : record(f.funder)
  return {
    funder: f.funder,
    funderIsContract: f.contract || undefined,
    funderVia: f.via || undefined,
    fundedEth: f.eth,
    funderLaunches: r ? r.devLaunches : undefined,
    funderRugRate: r && r.devSeen ? r.devRugRate : undefined,
    funderCaught: r?.caught || undefined,
  }
}
