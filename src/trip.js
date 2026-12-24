// Qali's trips. Each Qali carries a bag: its own Kernel v3 smart account, owned by the user (a passkey in
// the app, any signer in tests). For a trip, the owner grants Qali a permission that is limited three ways,
// all enforced on-chain by audited ZeroDev modules already deployed on Robinhood Chain:
//   - only the destination contracts and functions on the trip plan (call policy),
//   - only until the trip ends (timestamp policy),
//   - only with what is in the bag (the bag is a separate account; the user's main wallet is never touched).
// Qalibre bundles its own user operations: it signs them with Qali's trip key and submits them to the
// EntryPoint from its relayer, prefunding gas, so neither the user nor a third-party bundler is needed.
import { createPublicClient, createWalletClient, http, parseAbi, zeroAddress, encodeFunctionData } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { entryPoint07Address, toPackedUserOperation, getUserOperationHash } from 'viem/account-abstraction'
import { createKernelAccount, addressToEmptyAccount } from '@zerodev/sdk'
import { KERNEL_V3_1, getEntryPoint } from '@zerodev/sdk/constants'
import { signerToEcdsaValidator } from '@zerodev/ecdsa-validator'
import { toPermissionValidator, serializePermissionAccount, deserializePermissionAccount } from '@zerodev/permissions'
import { toECDSASigner } from '@zerodev/permissions/signers'
import { toCallPolicy, toTimestampPolicy, CallPolicyVersion } from '@zerodev/permissions/policies'
import { check } from './gate.js'

export const ENTRY_POINT = getEntryPoint('0.7')
export const KERNEL = KERNEL_V3_1
const EP_ABI = parseAbi([
  'function depositTo(address) payable',
  'function balanceOf(address) view returns (uint256)',
  'function handleOps((address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature)[] ops, address beneficiary)',
])

export function chain(rpcUrl, id) {
  return { id, name: 'Robinhood Chain', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } }
}
export const clientFor = (rpcUrl, id) => createPublicClient({ chain: chain(rpcUrl, id), transport: http(rpcUrl) })

/** The bag: a Kernel account owned by `owner` (a viem signer). `index` lets one owner hold several bags. */
export async function bag(client, owner, index = 0n) {
  const sudo = await signerToEcdsaValidator(client, { signer: owner, entryPoint: ENTRY_POINT, kernelVersion: KERNEL })
  return createKernelAccount(client, { plugins: { sudo }, entryPoint: ENTRY_POINT, kernelVersion: KERNEL, index })
}

/**
 * The owner approves one trip. `stops` lists every call Qali may make: { target, abi, functionName }.
 * Returns a serialized permission that only Qali's trip key can use, and only until `until` (unix seconds).
 */
export async function grantTrip(client, owner, { index = 0n, tripKey, stops, until }) {
  const sudo = await signerToEcdsaValidator(client, { signer: owner, entryPoint: ENTRY_POINT, kernelVersion: KERNEL })
  const signer = await toECDSASigner({ signer: addressToEmptyAccount(tripKey) })
  const permission = await toPermissionValidator(client, {
    entryPoint: ENTRY_POINT,
    kernelVersion: KERNEL,
    signer,
    policies: [
      toCallPolicy({
        policyVersion: CallPolicyVersion.V0_0_4,
        permissions: stops.map((s) => ({ target: s.target, abi: s.abi, functionName: s.functionName, valueLimit: 0n })),
      }),
      toTimestampPolicy({ validAfter: 0, validUntil: until }),
    ],
  })
  const account = await createKernelAccount(client, { plugins: { sudo, regular: permission }, entryPoint: ENTRY_POINT, kernelVersion: KERNEL, index })
  return serializePermissionAccount(account)
}

/**
 * Plan a trip to a place: run Qali's checks first, and only grant the trip if every one passes.
 * A place that fails is turned back: no permission is made, so Qali has no key that could spend anything there.
 * Returns { go: true, permission, flags } or { go: false, reasons, failed, flags }.
 */
export async function planTrip(client, owner, facts, trip) {
  const c = check(facts)
  if (!c.go) return { go: false, reasons: c.reasons, failed: c.failed, flags: c.flags }
  return { go: true, permission: await grantTrip(client, owner, trip), flags: c.flags }
}

/** Qali's side of the trip: rebuild the bag from the permission and its trip key. */
export async function onTrip(client, permission, tripKeyPrivate) {
  const signer = await toECDSASigner({ signer: privateKeyToAccount(tripKeyPrivate) })
  return deserializePermissionAccount(client, ENTRY_POINT, KERNEL, permission, signer)
}

/**
 * Sends one user operation for `account` with the given calls, bundled by Qalibre itself.
 * `relayer` is a viem wallet client that pays gas into the EntryPoint for the bag (the sponsor).
 */
export async function go(client, relayer, account, calls, { gas = 600_000n } = {}) {
  const [callData, nonce, factory, fees] = await Promise.all([
    account.encodeCalls(calls),
    account.getNonce(),
    account.getFactoryArgs(),
    client.estimateFeesPerGas().catch(async () => { const p = await client.getGasPrice(); return { maxFeePerGas: p * 2n, maxPriorityFeePerGas: 0n } }),
  ])
  const deployed = !!(await client.getCode({ address: account.address }))
  const op = {
    sender: account.address,
    nonce,
    ...(deployed ? {} : { factory: factory.factory, factoryData: factory.factoryData }),
    callData,
    callGasLimit: gas,
    verificationGasLimit: deployed ? 400_000n : 1_200_000n,
    preVerificationGas: 80_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas ?? 0n,
    signature: '0x',
  }
  op.signature = await account.signUserOperation(op)
  // Sponsor: top the bag's EntryPoint deposit up to the most this operation could cost.
  const need = (op.callGasLimit + op.verificationGasLimit + op.preVerificationGas) * op.maxFeePerGas
  const have = await client.readContract({ address: ENTRY_POINT.address, abi: EP_ABI, functionName: 'balanceOf', args: [account.address] })
  if (have < need) {
    const h = await relayer.writeContract({ address: ENTRY_POINT.address, abi: EP_ABI, functionName: 'depositTo', args: [account.address], value: need - have })
    await client.waitForTransactionReceipt({ hash: h })
  }
  const hash = await relayer.writeContract({ address: ENTRY_POINT.address, abi: EP_ABI, functionName: 'handleOps', args: [[toPackedUserOperation(op)], relayer.account.address], gas: 3_000_000n })
  const receipt = await client.waitForTransactionReceipt({ hash })
  if (receipt.status !== 'success') throw new Error('trip transaction reverted')
  // handleOps succeeds even when the inner call fails; the UserOperationEvent says which.
  const ev = receipt.logs.find((l) => l.address.toLowerCase() === ENTRY_POINT.address.toLowerCase() && l.topics[0] === '0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f')
  const ok = ev ? BigInt('0x' + ev.data.slice(2 + 64, 2 + 128)) === 1n : false
  return { hash, ok, userOpHash: ev?.topics[1] }
}

export { createWalletClient, http, zeroAddress, encodeFunctionData, getUserOperationHash, entryPoint07Address }
