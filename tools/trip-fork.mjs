// End-to-end trip on a local fork of Robinhood Chain testnet:
//   node tools/trip-fork.mjs <souvenirs> <guestbook>   (anvil fork on 127.0.0.1:8546)
import { parseAbi, encodeFunctionData } from 'viem'
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import { clientFor, chain, bag, grantTrip, onTrip, go, createWalletClient, http } from '../src/trip.js'

const RPC = 'http://127.0.0.1:8546', ID = 46630
const [S, G] = process.argv.slice(2)
const client = clientFor(RPC, ID)
const relayer = createWalletClient({ chain: chain(RPC, ID), transport: http(RPC), account: privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d') })
const GB = parseAbi(['function sign(string note) returns (uint256)'])
const SV = parseAbi(['function balanceOf(address,uint256) view returns (uint256)', 'function setApprovalForAll(address,bool)'])

const owner = privateKeyToAccount(generatePrivateKey())
const tripKey = generatePrivateKey()
const home = await bag(client, owner)
console.log('bag', home.address)

const now = Number((await client.getBlock()).timestamp)
const permission = await grantTrip(client, owner, { tripKey: privateKeyToAccount(tripKey).address, stops: [{ target: G, abi: GB, functionName: 'sign' }], until: now + 3600 })
const qali = await onTrip(client, permission, tripKey)
console.log('same bag', qali.address === home.address)

const r1 = await go(client, relayer, qali, [{ to: G, value: 0n, data: encodeFunctionData({ abi: GB, functionName: 'sign', args: ['Qali was here. Lovely place.'] }) }])
console.log('1. sign guestbook:', r1.ok ? 'ok' : 'FAILED', r1.hash)
console.log('   souvenirs in bag:', await client.readContract({ address: S, abi: SV, functionName: 'balanceOf', args: [qali.address, 1n] }))

// Off the plan: Qali tries to approve someone over the bag's souvenirs. Must be refused.
const off = await go(client, relayer, qali, [{ to: S, value: 0n, data: encodeFunctionData({ abi: SV, functionName: 'setApprovalForAll', args: [relayer.account.address, true] }) }]).then((r) => (r.ok ? 'ALLOWED (bad)' : 'inner call failed'), (e) => 'refused: ' + (e.shortMessage || e.message).split('\n')[0])
console.log('2. off-plan call:', off)

// After the trip ends the permission is dead.
await client.request({ method: 'evm_increaseTime', params: [7200] }); await client.request({ method: 'evm_mine', params: [] })
const late = await go(client, relayer, qali, [{ to: G, value: 0n, data: encodeFunctionData({ abi: GB, functionName: 'sign', args: ['again'] }) }]).then((r) => (r.ok ? 'ALLOWED (bad)' : 'inner call failed'), (e) => 'refused: ' + (e.shortMessage || e.message).split('\n')[0])
console.log('3. after trip ended:', late)
