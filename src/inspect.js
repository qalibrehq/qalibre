// What a token's contract lets its owner do. Reads the deployed bytecode (and the implementation
// behind a proxy), lists the function selectors it can dispatch, and matches them against powers
// that matter to a holder: minting, pausing, blacklisting, changing fees or limits, upgrading.
// No source code or explorer API needed, so it works for every contract on the chain.
import { keccak256, toHex, getAddress, encodeFunctionData } from 'viem'
import { rpc, isContract } from './chain.js'

const SLOT = {
  impl: '0x360894a13ba1a3210667c828492db98dca3e2076c3732ed3e7b6c2a0b6d4fe1e', // EIP-1967 implementation
  admin: '0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103', // EIP-1967 admin
  beacon: '0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50', // EIP-1967 beacon
}
const sel = (sig) => keccak256(toHex(sig)).slice(0, 10)

/** Powers a holder should know about, each with the signatures that grant it. */
export const POWERS = [
  { key: 'mint', label: 'Can create new tokens', sigs: ['mint(address,uint256)', 'mint(uint256)', 'mintTo(address,uint256)', 'issue(uint256)'] },
  { key: 'pause', label: 'Can pause all transfers', sigs: ['pause()', 'setPaused(bool)', 'pauseTrading()'] },
  { key: 'blacklist', label: 'Can block wallets from selling', sigs: ['blacklist(address)', 'addToBlacklist(address)', 'setBlacklist(address,bool)', 'blacklistAddress(address,bool)', 'setBots(address[],bool)', 'addBots(address[])', 'setBot(address,bool)', 'freeze(address)', 'freezeAccount(address,bool)', 'blockAddress(address)'] },
  { key: 'fees', label: 'Can change buy and sell tax', sigs: ['setFee(uint256)', 'setFees(uint256,uint256)', 'setTaxes(uint256,uint256)', 'setBuyFee(uint256)', 'setSellFee(uint256)', 'setTax(uint256)', 'updateFees(uint256,uint256)', 'setBuyTax(uint256)', 'setSellTax(uint256)', 'updateBuyFees(uint256,uint256,uint256)', 'updateSellFees(uint256,uint256,uint256)'] },
  { key: 'limits', label: 'Can cap how much a wallet holds or sells', sigs: ['setMaxTxAmount(uint256)', 'setMaxWallet(uint256)', 'setMaxWalletSize(uint256)', 'updateMaxTxnAmount(uint256)', 'updateMaxWalletAmount(uint256)', 'setMaxTx(uint256)'] },
  { key: 'trading', label: 'Controls when trading opens', sigs: ['enableTrading()', 'openTrading()', 'setTradingEnabled(bool)', 'startTrading()', 'setTrading(bool)'] },
  { key: 'upgrade', label: 'Can replace the contract code', sigs: ['upgradeTo(address)', 'upgradeToAndCall(address,bytes)'] },
].map((p) => ({ ...p, sels: p.sigs.map(sel) }))

/** Every 4-byte value the code pushes with PUSH4: a superset of the selectors it dispatches. */
export function selectors(code) {
  const b = Buffer.from(code.slice(2), 'hex')
  const out = new Set()
  for (let i = 0; i < b.length; i++) {
    const op = b[i]
    if (op === 0x63 && i + 4 < b.length) out.add('0x' + b.subarray(i + 1, i + 5).toString('hex'))
    if (op >= 0x60 && op <= 0x7f) i += op - 0x5f // skip push data
  }
  return out
}

/** The 32-byte constants a contract pushes (PUSH32), which is where custom proxies name their slots. */
function push32(code) {
  const b = Buffer.from(code.slice(2), 'hex')
  const out = []
  for (let i = 0; i < b.length; i++) {
    const op = b[i]
    if (op === 0x7f && i + 32 < b.length) out.push('0x' + b.subarray(i + 1, i + 33).toString('hex'))
    if (op >= 0x60 && op <= 0x7f) i += op - 0x5f
  }
  return [...new Set(out)].slice(0, 6)
}

const addr = (word) => (word && word !== '0x' && BigInt(word) !== 0n ? getAddress('0x' + word.slice(-40)) : null)
const OWNER = [{ type: 'function', name: 'owner', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] }]
const IMPL = [{ type: 'function', name: 'implementation', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] }]
const dead = (a) => !a || /^0x0{36}(0{4}|dead)$/i.test(a)

/** Inspect one contract: proxy layout, owner, and the powers its code holds. */
export async function inspect(address) {
  const a = getAddress(address)
  const [code, impl, admin, beacon, owner] = await rpc([
    ['eth_getCode', [a, 'latest']],
    ['eth_getStorageAt', [a, SLOT.impl, 'latest']],
    ['eth_getStorageAt', [a, SLOT.admin, 'latest']],
    ['eth_getStorageAt', [a, SLOT.beacon, 'latest']],
    ['eth_call', [{ to: a, data: encodeFunctionData({ abi: OWNER, functionName: 'owner' }) }, 'latest']],
  ])
  if (!isContract(code)) return { address: a, contract: false }

  let proxy = null
  const minimal = code.match(/^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/i)
  if (minimal) proxy = { type: 'clone', impl: getAddress('0x' + minimal[1]), admin: null }
  else if (addr(impl)) proxy = { type: 'upgradeable', impl: addr(impl), admin: addr(admin) }
  else if (addr(beacon)) {
    const b = addr(beacon)
    const res = await rpc(['eth_call', [{ to: b, data: encodeFunctionData({ abi: IMPL, functionName: 'implementation' }) }, 'latest']]).catch(() => null)
    proxy = { type: 'beacon', impl: addr(res), admin: b }
  }

  // Any other small contract that forwards every call (DELEGATECALL) keeps its implementation in a
  // slot it names in its own code: read each 32-byte constant it pushes and take the first that holds code.
  if (!proxy && code.length < 4000 && /f4/i.test(code)) {
    const slots = push32(code)
    if (slots.length) {
      const vals = await rpc(slots.map((s) => ['eth_getStorageAt', [a, s, 'latest']]))
      const cands = vals.map(addr).filter(Boolean)
      const codes = cands.length ? await rpc(cands.map((c) => ['eth_getCode', [c, 'latest']])) : []
      const i = codes.findIndex((c) => isContract(c))
      if (i >= 0) proxy = { type: 'upgradeable', impl: cands[i], admin: null }
    }
  }

  let logic = code
  if (proxy?.impl) logic = (await rpc(['eth_getCode', [proxy.impl, 'latest']])) || code
  const found = selectors(logic)
  if (proxy && proxy.type !== 'clone') for (const s of selectors(code)) found.add(s)

  const own = owner && owner.length === 66 ? addr(owner) : null
  const powers = POWERS.filter((p) => p.sels.some((s) => found.has(s))).map(({ key, label }) => ({ key, label }))
  if (proxy?.type === 'upgradeable' || proxy?.type === 'beacon') {
    if (!powers.some((p) => p.key === 'upgrade')) powers.push({ key: 'upgrade', label: 'Can replace the contract code' })
  }
  const renounced = own === null ? !found.has(sel('owner()')) ? null : true : dead(own)
  return {
    address: a,
    contract: true,
    size: (logic.length - 2) / 2,
    proxy,
    owner: own && !dead(own) ? own : null,
    renounced, // true: owner set to zero, false: someone holds it, null: no owner() at all
    powers,
    // Owner-gated powers stop mattering once ownership is gone; upgrades depend on the proxy admin instead.
    live: powers.filter((p) => (p.key === 'upgrade' ? !!proxy?.admin || proxy?.type === 'upgradeable' : renounced !== true)),
  }
}
