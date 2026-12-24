// Builder claims, end to end on a local fork of Robinhood Chain testnet (anvil on 127.0.0.1:8546):
//   node tools/claims-fork.mjs
// Deploys Passport and Trips, a builder claims their place with a souvenir and a free mint, then a Qali visits
// and brings both home. Then everything that must not work is tried.
import { readFileSync } from 'node:fs'
import { parseAbi, createWalletClient, http, getAddress } from 'viem'
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import { clientFor, bag, grantTrip, chain } from '../src/trip.js'
import { explorer, PASSPORT_ABI } from '../src/explore.js'
import { places, TRIPS_ABI } from '../src/places.js'
import { open } from '../src/db.js'

const RPC = 'http://127.0.0.1:8546', ID = 46630
const DEPLOYER = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' // anvil #0
const RELAYER = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d' // anvil #1
const art = (n) => JSON.parse(readFileSync(new URL(`../contracts/out/${n}.sol/${n}.json`, import.meta.url), 'utf8'))
const client = clientFor(RPC, ID)
const dep = createWalletClient({ chain: chain(RPC, ID), transport: http(RPC), account: privateKeyToAccount(DEPLOYER) })
const relayerAddr = privateKeyToAccount(RELAYER).address
const deploy = async (n, args, bytecode) => {
  const hash = await dep.deployContract({ abi: art(n).abi, bytecode: bytecode || art(n).bytecode.object, args })
  return (await client.waitForTransactionReceipt({ hash })).contractAddress
}
const say = (k, v) => console.log(k.padEnd(38), v)

const PASSPORT = await deploy('Passport', [''])
const TRIPS = await deploy('Trips', [PASSPORT, relayerAddr, 'https://qalibre.app/souvenir/{id}.json'])
// The builder's own contract: a free mint, one badge per call (same as FreeMint in Trips.t.sol).
const MINT_ABI = parseAbi(['function mint(address to)', 'function badges(address) view returns (uint256)'])
const fm = JSON.parse(readFileSync(new URL('../contracts/out/Trips.t.sol/FreeMint.json', import.meta.url), 'utf8'))
const MINT = (await client.waitForTransactionReceipt({ hash: await dep.deployContract({ abi: fm.abi, bytecode: fm.bytecode.object }) })).contractAddress
say('deployed', `Passport ${PASSPORT}  Trips ${TRIPS}  mint ${MINT}`)

const db = open(':memory:')
const builder = privateKeyToAccount(generatePrivateKey()), stranger = privateKeyToAccount(generatePrivateKey())
const place = { id: 1, token: '0x00000000000000000000000000000000000a11ce', go: true }
db.run('INSERT INTO tokens (address, first_block, creator) VALUES (?, 0, ?)', place.token, builder.address.toLowerCase())
const pl = places(db, { rpc: RPC, chainId: ID, trips: TRIPS, relayerKey: RELAYER, host: 'qalibre.app', avoid: [PASSPORT] })
const ex = explorer(db, { rpc: RPC, chainId: ID, passport: PASSPORT, trips: TRIPS, claimed: (t) => pl.get(t), relayerKey: RELAYER, secret: 'fork-test', scouts: { get: () => place } })

// 1-3: who may claim, and what.
const m1 = pl.message(place.token, { souvenir: 'Harbour pass', target: MINT, fn: 'mint(address)' })
say('1. a stranger signs the claim', await pl.claim(m1.message, await stranger.signMessage({ message: m1.message })).then(() => 'CLAIMED (bad)', (e) => 'refused: ' + e.message))
const m2 = pl.message(place.token, { souvenir: 'Harbour pass', target: MINT, fn: 'mint(address)' })
const forged = m2.message.replace('Harbour pass', 'Free money')
say('2. message changed after signing', await pl.claim(forged, await builder.signMessage({ message: m2.message })).then(() => 'CLAIMED (bad)', (e) => 'refused: ' + e.message))
say('3. action pointed at the Passport', await Promise.resolve().then(() => pl.message(place.token, { souvenir: 'x pass', target: PASSPORT, fn: 'stamp(address)' })).then(async (m) => pl.claim(m.message, await builder.signMessage({ message: m.message }))).then(() => 'CLAIMED (bad)', (e) => 'refused: ' + e.message))
const c = await pl.claim(m2.message, await builder.signMessage({ message: m2.message }))
const onchain = await client.readContract({ address: TRIPS, abi: TRIPS_ABI, functionName: 'places', args: [place.token] })
say('4. the builder claims', c.live ? `live, souvenir "${c.souvenir}", ${c.fn} on chain: ${onchain[0]} ${onchain[1]} ${onchain[2]}` : 'NOT LIVE (bad)')

// 5: a Qali explores and visits.
const owner = privateKeyToAccount(generatePrivateKey())
const home = await bag(client, owner)
const plan = ex.plan(7)
const now = Number((await client.getBlock()).timestamp)
const permission = await grantTrip(client, owner, { tripKey: plan.tripKey, until: now + 7 * 86400, stops: [
  { target: PASSPORT, abi: PASSPORT_ABI, functionName: 'stamp' }, { target: TRIPS, abi: TRIPS_ABI, functionName: 'bring' }] })
await ex.permit(7, home.address, permission)
const t = await ex.visit(7, place)
const SOUV = parseAbi(['function balanceOf(address, uint256) view returns (uint256)'])
const got = await client.readContract({ address: TRIPS, abi: SOUV, functionName: 'balanceOf', args: [home.address, BigInt(place.token)] })
const badges = await client.readContract({ address: MINT, abi: MINT_ABI, functionName: 'badges', args: [home.address] })
say('5. Qali visits the claimed place', t.ok ? `visitor #${t.visitor}, souvenir "${t.souvenir}" (${got} in its account), builder mint ran: ${t.acted === 1} (${badges} badge)` : 'FAILED ' + t.error)
say('6. Qali visits it again', (await ex.visit(7, place)).id === t.id ? 'kept the first visit, nothing new' : 'NEW (bad)')

// 7: an unclaimed place is still visited and stamped, with nothing to bring.
const plain = { id: 2, token: '0x00000000000000000000000000000000000b0b00', go: true }
const ex2 = explorer(db, { rpc: RPC, chainId: ID, passport: PASSPORT, trips: TRIPS, claimed: (tk) => pl.get(tk), relayerKey: RELAYER, secret: 'fork-test', scouts: { get: () => plain } })
const t2 = await ex2.visit(7, plain)
say('7. an unclaimed place', t2.ok ? `stamped visitor #${t2.visitor}, souvenir: ${t2.souvenir ?? 'none'}` : 'FAILED ' + t2.error)
console.log('souvenir id', getAddress(place.token), '=', BigInt(place.token).toString(16).padStart(64, '0'))
