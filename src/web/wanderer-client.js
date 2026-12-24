// Browser side of Qalibre Wanderer: make or unlock a passkey, and derive the Qali smart account it owns.
// Bundled by tools/build-web.mjs into assets/wanderer.js.
import { createPublicClient, http } from 'viem'
import { createKernelAccount } from '@zerodev/sdk'
import { KERNEL_V3_1, getEntryPoint } from '@zerodev/sdk/constants'
import { toPasskeyValidator, toWebAuthnKey, WebAuthnMode, PasskeyValidatorContractVersion } from '@zerodev/passkey-validator'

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
  async me() {
    const r = await fetch('/api/wanderer/me')
    return r.ok ? (await r.json()).wanderer : null
  },
}
window.dispatchEvent(new Event('qali-ready'))
