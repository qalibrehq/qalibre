// Where a place Qali never watched launch came from: the block it first minted in and the wallet that sent that
// transaction. Robinhood Chain's public RPC keeps no old state but keeps every log, so Qali finds the launch from
// the first mint (a Transfer out of the zero address) and reads the full history from there.
import { getAddress } from 'viem'
import { logs, rpc } from './chain.js'

const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ZERO = '0x' + '0'.repeat(64)
const NFT = ['0x80ac58cd', '0xd9b67a26'] // ERC-721, ERC-1155

/** The first mint in a list of logs, oldest first, or null. Pure, so it can be tested without the chain. */
export function firstMint(list) {
  let best = null
  for (const l of list) {
    const b = Number(BigInt(l.blockNumber)), i = Number(BigInt(l.logIndex ?? '0x0'))
    if (!best || b < best.block || (b === best.block && i < best.index)) best = { block: b, index: i, tx: l.transactionHash }
  }
  return best
}

/** Launch block, maker and launch time of a token or collection, or null when no mint is on the chain. */
export async function origin(address, top) {
  const mints = await logs({ address, topics: [TRANSFER, ZERO] }, 0, top)
  const first = firstMint(mints)
  if (!first) return null
  const [tx, blk] = await rpc([['eth_getTransactionByHash', [first.tx]], ['eth_getBlockByNumber', ['0x' + first.block.toString(16), false]]])
  return { block: first.block, maker: tx?.from ? getAddress(tx.from) : null, at: blk?.timestamp ? Number(BigInt(blk.timestamp)) : null }
}

/** True when the contract says it is an NFT collection. */
export async function isCollection(address) {
  const calls = NFT.map((id) => ['eth_call', [{ to: address, data: '0x01ffc9a7' + id.slice(2).padEnd(64, '0') }, 'latest']])
  const out = await rpc(calls).catch(() => [])
  return out.some((r) => { try { return typeof r === 'string' && r.length > 2 && BigInt(r) === 1n } catch { return false } })
}
