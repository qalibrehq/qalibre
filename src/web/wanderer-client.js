// Browser side of Qalibre Wanderer: make or unlock a passkey, and derive the Qali smart account it owns.
// Bundled by tools/build-web.mjs into assets/wanderer.js.
import { createPublicClient, http, parseAbi } from 'viem'
import { createKernelAccount, addressToEmptyAccount } from '@zerodev/sdk'
import { toPermissionValidator, serializePermissionAccount } from '@zerodev/permissions'
import { toECDSASigner } from '@zerodev/permissions/signers'
import { toCallPolicy, toTimestampPolicy, CallPolicyVersion } from '@zerodev/permissions/policies'
import { KERNEL_V3_1, getEntryPoint } from '@zerodev/sdk/constants'
import { toPasskeyValidator, toWebAuthnKey, deserializePasskeyValidator, WebAuthnMode, PasskeyValidatorContractVersion } from '@zerodev/passkey-validator'
const STAMP = parseAbi(['function stamp(address place) returns (uint256)'])
const BRING = parseAbi(['function bring(address place) returns (bool)'])

const CHAIN = window.QALI_CHAIN // { id, rpc } from the page
const chain = { id: CHAIN.id, name: 'Robinhood Chain', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [CHAIN.rpc] } } }
const client = createPublicClient({ chain, transport: http(CHAIN.rpc) })
const entryPoint = getEntryPoint('0.7')

async function qaliFor(mode, name) {
  const webAuthnKey = await toWebAuthnKey({ passkeyName: name || 'Qali explorer', passkeyServerUrl: '/api/passkey', mode, rpID: location.hostname })
  const validator = await toPasskeyValidator(client, { webAuthnKey, entryPoint, kernelVersion: KERNEL_V3_1, validatorContractVersion: PasskeyValidatorContractVersion.V0_0_3_PATCHED })
  const account = await createKernelAccount(client, { plugins: { sudo: validator }, entryPoint, kernelVersion: KERNEL_V3_1 })
  return { account, validator }
}

async function save(name, account, validator, scarf) {
  const r = await fetch('/api/wanderer/me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, scarf, address: account.address, validator: validator.getSerializedData() }) })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error || 'Could not save your Qali.')
  return j.wanderer
}

window.Qali = {
  /** New person: create a passkey, then their Qali. */
  async create(name, scarf) {
    const { account, validator } = await qaliFor(WebAuthnMode.Register, name)
    return save(name, account, validator, scarf)
  },
  /** Returning person: unlock with the passkey they already have. */
  async unlock(name, scarf) {
    const { account, validator } = await qaliFor(WebAuthnMode.Login)
    const me = await fetch('/api/wanderer/me').then((r) => r.json())
    if (me.wanderer) return me.wanderer
    return save(name || 'Qali', account, validator, scarf)
  },
  /**
   * Let Qali explore for a week. One passkey prompt approves a permission for Qali's trip key that can only
   * call Passport.stamp and Trips.bring (taking home a claimed place's souvenir), and only until the date shown. The server keeps it and cannot widen it.
   */
  async explore() {
    const r = await fetch('/api/qali/plan')
    const p = await r.json()
    if (!r.ok) throw new Error(p.error || 'Qali cannot explore right now.')
    const pc = createPublicClient({ chain: { ...chain, id: p.chainId, rpcUrls: { default: { http: [p.rpc] } } }, transport: http(p.rpc) })
    const sudo = await deserializePasskeyValidator(pc, { serializedData: p.validator, entryPoint, kernelVersion: KERNEL_V3_1 })
    const signer = await toECDSASigner({ signer: addressToEmptyAccount(p.tripKey) })
    const regular = await toPermissionValidator(pc, {
      entryPoint, kernelVersion: KERNEL_V3_1, signer,
      policies: [
        toCallPolicy({ policyVersion: CallPolicyVersion.V0_0_4, permissions: [{ target: p.passport, abi: STAMP, functionName: 'stamp', valueLimit: 0n }, ...(p.trips ? [{ target: p.trips, abi: BRING, functionName: 'bring', valueLimit: 0n }] : [])] }),
        toTimestampPolicy({ validAfter: 0, validUntil: p.until }),
      ],
    })
    const account = await createKernelAccount(pc, { plugins: { sudo, regular }, entryPoint, kernelVersion: KERNEL_V3_1 })
    const permission = await serializePermissionAccount(account)
    const k = await fetch('/api/qali/explore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ permission }) })
    const j = await k.json()
    if (!k.ok) throw new Error(j.error || 'Qali could not save that.')
    return j
  },
  async me() {
    const r = await fetch('/api/wanderer/me')
    return r.ok ? (await r.json()).wanderer : null
  },
}
window.dispatchEvent(new Event('qali-ready'))
