// End-to-end Qali visit on a local fork of Robinhood Chain testnet (anvil on 127.0.0.1:8546):
//   node tools/explore-fork.mjs <passport>
// The owner approves a week of exploring; Qali stamps a place that passed; then everything Qali must not do is tried.
import { parseAbi, encodeFunctionData } from 'viem'
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import { clientFor, bag, grantTrip, onTrip, go, chain, createWalletClient, http } from '../src/trip.js'
import { explorer, PASSPORT_ABI } from '../src/explore.js'
import { open } from '../src/db.js'

const RPC = 'http://127.0.0.1:8546', ID = 46630
const [PASSPORT] = process.argv.slice(2)
const RELAYER = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d' // anvil's second test account
const client = clientFor(RPC, ID)
const db = open(':memory:')
const passed = { id: 1, token: '0x00000000000000000000000000000000000a11ce', go: true }
const failed = { id: 2, token: '0x0000000000000000000000000000000000000bad', go: false }
const ex = explorer(db, { rpc: RPC, chainId: ID, passport: PASSPORT, relayerKey: RELAYER, secret: 'fork-test', scouts: { get: (id) => [passed, failed][id - 1] } })

const owner = privateKeyToAccount(generatePrivateKey()) // stands in for the passkey
const home = await bag(client, owner)
const plan = ex.plan(7)
const now = Number((await client.getBlock()).timestamp)
const permission = await grantTrip(client, owner, { tripKey: plan.tripKey, stops: [{ target: PASSPORT, abi: PASSPORT_ABI, functionName: 'stamp' }], until: now + 7 * 86400 })
const say = (k, v) => console.log(k.padEnd(34), v)

say('1. approval kept', JSON.stringify(await ex.permit(7, home.address, permission)))
const t = await ex.visit(7, passed)
say('2. visit a place that passed', t.ok ? `stamped, visitor #${t.visitor}, ${t.tx}` : 'FAILED ' + t.error)
const st = await client.readContract({ address: PASSPORT, abi: PASSPORT_ABI, functionName: 'stampOf', args: [home.address, passed.token] })
say('   on-chain stamp in the Qali', `visitor ${st[1]}, at ${st[0]}`)
say('3. same place again', (await ex.visit(7, passed)).id === t.id ? 'kept the first stamp, no new trip' : 'NEW TRIP (bad)')
say('4. a place that failed a check', await ex.visit(7, failed).then(() => 'VISITED (bad)', (e) => 'refused: ' + e.message))

// Qali's key tries anything other than stamping. The account itself must refuse it.
const qali = await onTrip(client, permission, '0x' + (await import('node:crypto')).createHmac('sha256', 'fork-test').update(`qali-trip:${ID}:7`).digest('hex'))
const relayer = createWalletClient({ chain: chain(RPC, ID), transport: http(RPC), account: privateKeyToAccount(RELAYER) })
const ERC20 = parseAbi(['function approve(address,uint256)'])
const off = await go(client, relayer, qali, [{ to: '0x0000000000000000000000000000000000000bad', value: 0n, data: encodeFunctionData({ abi: ERC20, functionName: 'approve', args: [relayer.account.address, 1n] }) }]).then((r) => (r.ok ? 'ALLOWED (bad)' : 'inner call failed'), (e) => 'refused by the account')
say('5. Qali tries an approval', off)

// A permission that allows more than stamping is rejected before it is kept.
const wide = await grantTrip(client, owner, { index: 0n, tripKey: plan.tripKey, stops: [{ target: '0x0000000000000000000000000000000000000bad', abi: ERC20, functionName: 'approve' }], until: now + 7 * 86400 })
say('6. approval that allows more', await ex.permit(7, home.address, wide).then(() => 'KEPT (bad)', (e) => 'rejected: ' + e.message))
say('7. approval for someone else', await ex.permit(7, '0x000000000000000000000000000000000000dEaD', permission).then(() => 'KEPT (bad)', (e) => 'rejected: ' + e.message))

// After the week the approval is dead on-chain, whatever the server does.
await client.request({ method: 'evm_increaseTime', params: [8 * 86400] }); await client.request({ method: 'evm_mine', params: [] })
const late = await go(client, relayer, qali, [{ to: PASSPORT, value: 0n, data: encodeFunctionData({ abi: PASSPORT_ABI, functionName: 'stamp', args: ['0x00000000000000000000000000000000000c0ffe'] }) }]).then((r) => (r.ok ? 'ALLOWED (bad)' : 'inner call failed'), () => 'refused by the account')
say('8. after the week ends', late)
