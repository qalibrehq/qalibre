// Passkey sign-in (Face ID, fingerprint, phone lock), served by Qalibre itself. The four endpoints match
// what ZeroDev's toWebAuthnKey expects from a "passkey server", so the same passkey both signs the person
// in here and owns their Qali's smart account on Robinhood Chain through the WebAuthn validator.
// Only public keys are stored. Nothing here can sign for anyone.
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server'

const now = () => Math.floor(Date.now() / 1000)
const TTL = 5 * 60_000

export function passkeys(db, cfg) {
  db.run(`CREATE TABLE IF NOT EXISTS passkeys (
    id      TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    spki    TEXT NOT NULL,
    cose    TEXT NOT NULL,
    counter INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL
  )`)
  const base = new URL(cfg.BASE_URL)
  const rpID = base.hostname
  const origin = base.origin
  const challenges = new Map() // challenge -> expiry (ms); each is used once

  const remember = (c) => {
    for (const [k, exp] of challenges) if (exp < Date.now()) challenges.delete(k)
    challenges.set(c, Date.now() + TTL)
  }
  const spend = (c) => {
    const ok = (challenges.get(c) || 0) > Date.now()
    challenges.delete(c)
    return ok
  }

  async function registerOptions({ username }) {
    const options = await generateRegistrationOptions({
      rpName: 'Qalibre',
      rpID,
      userName: String(username || 'Qali explorer').slice(0, 64),
      attestationType: 'none',
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      supportedAlgorithmIDs: [-7], // P-256, the curve Robinhood Chain verifies natively
    })
    remember(options.challenge)
    return { options, userId: options.user.id }
  }

  /** Checks a new passkey and creates the person. Returns { verified, userId }. */
  async function registerVerify({ cred }, createUser) {
    const v = await verifyRegistrationResponse({ response: cred, expectedChallenge: spend, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true })
    if (!v.verified || !v.registrationInfo) return { verified: false }
    const spki = cred?.response?.publicKey
    if (!spki) return { verified: false }
    const { credential } = v.registrationInfo
    if (db.get('SELECT 1 FROM passkeys WHERE id = ?', credential.id)) return { verified: false }
    const userId = createUser()
    db.run('INSERT INTO passkeys (id, user_id, spki, cose, counter, created) VALUES (?,?,?,?,?,?)',
      credential.id, userId, spki, Buffer.from(credential.publicKey).toString('base64url'), credential.counter, now())
    return { verified: true, userId }
  }

  async function loginOptions() {
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' })
    remember(options.challenge)
    return options
  }

  /** Checks a sign-in. Returns { verification: { verified }, pubkey, userId }. */
  async function loginVerify({ cred }, createUser) {
    const row = cred?.id ? db.get('SELECT * FROM passkeys WHERE id = ?', cred.id) : null
    if (!row) return { verification: { verified: false } }
    const v = await verifyAuthenticationResponse({
      response: cred,
      expectedChallenge: spend,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: { id: row.id, publicKey: new Uint8Array(Buffer.from(row.cose, 'base64url')), counter: row.counter },
    })
    if (!v.verified) return { verification: { verified: false } }
    db.run('UPDATE passkeys SET counter = ? WHERE id = ?', v.authenticationInfo.newCounter, row.id)
    // A passkey made while new accounts were saved under the wrong id points at nobody: give it its person now.
    let userId = row.user_id
    if (createUser && !db.get('SELECT 1 FROM users WHERE id = ?', userId)) {
      userId = createUser()
      db.run('UPDATE passkeys SET user_id = ? WHERE id = ?', userId, row.id)
    }
    return { verification: { verified: true }, pubkey: row.spki, userId }
  }

  return { rpID, registerOptions, registerVerify, loginOptions, loginVerify }
}
