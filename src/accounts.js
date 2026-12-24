// Accounts: sign in with a wallet (a free signature, no gas) or with X when an X app is configured.
// An account follows callers and tokens, saves receipts and links browsers for notifications.
// Callers prove which X handle is theirs by posting a short code, read back the same way calls are.
import { randomBytes, createHash } from 'node:crypto'
import { verifyMessage, getAddress, createPublicClient, http } from 'viem'
import { RPC_URL } from './chain.js'
import { readPost } from './x.js'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL, wallet TEXT UNIQUE, x_handle TEXT UNIQUE COLLATE NOCASE, x_name TEXT, x_id TEXT, claim_code TEXT, onboarded INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS user_follows (user_id INTEGER NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (user_id, kind, ref));
CREATE INDEX IF NOT EXISTS user_follows_target ON user_follows (kind, ref);
CREATE TABLE IF NOT EXISTS saves (user_id INTEGER NOT NULL, watch_id INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (user_id, watch_id));
CREATE TABLE IF NOT EXISTS sub_users (endpoint TEXT PRIMARY KEY, user_id INTEGER NOT NULL);
`
const now = () => Math.floor(Date.now() / 1000)
const DAY = 86400
export const SESSION_DAYS = 30
const norm = (kind, ref) => (kind === 'caller' ? String(ref).toLowerCase().replace(/^@?/, '@') : kind === 'token' ? String(ref).toLowerCase() : String(ref))

export function accounts(db, push, cfg) {
  for (const sql of SCHEMA.split(';').map((x) => x.trim()).filter(Boolean)) db.run(sql)
  const nonces = new Map() // nonce -> expiry (ms)
  const oauth = new Map() // state -> { verifier, next, exp }
  const host = new URL(cfg.BASE_URL).host

  // The database only keeps a hash of each sign-in token, so a copy of the database can't be used to sign in.
  const hashed = (token) => 'h:' + createHash('sha256').update(token).digest('base64url')
  const newSession = (userId) => {
    const token = randomBytes(24).toString('base64url')
    db.run('INSERT INTO sessions (token, user_id, created) VALUES (?,?,?)', hashed(token), userId, now())
    return token
  }
  const cookie = (token, maxAge = SESSION_DAYS * DAY) =>
    `qs=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cfg.BASE_URL.startsWith('https:') ? '; Secure' : ''}`

  /** The signed-in user for a request, or null. */
  function session(req) {
    const token = String(req.headers.cookie || '').match(/(?:^|;\s*)qs=([\w-]+)/)?.[1]
    if (!token) return null
    const s = db.get('SELECT * FROM sessions WHERE token = ?', hashed(token))
    if (!s || now() - s.created > SESSION_DAYS * DAY) return null
    const u = db.get('SELECT * FROM users WHERE id = ?', s.user_id)
    return u ? { ...u, token } : null
  }
  const signOut = (token) => db.run('DELETE FROM sessions WHERE token = ?', hashed(token))

  // ---- wallet ----
  // Ordinary wallets are checked locally. Smart wallets (contract accounts, including ones not deployed
  // yet) sign through their contract, so those are checked on Robinhood Chain (ERC-1271 and ERC-6492).
  const chain = createPublicClient({ transport: http(RPC_URL, { timeout: 15000, retryCount: 2 }) })
  async function walletSigned(address, message, signature) {
    try { if (await verifyMessage({ address, message, signature })) return true } catch {}
    try { return await chain.verifyMessage({ address, message, signature }) } catch { return false }
  }
  function walletMessage() {
    for (const [n, exp] of nonces) if (exp < Date.now()) nonces.delete(n)
    const n = randomBytes(12).toString('hex')
    nonces.set(n, Date.now() + 10 * 60_000)
    return `Sign in to Qalibre at ${host}\n\nThis signature only proves the wallet is yours. It costs nothing and moves nothing.\n\nNonce: ${n}\nIssued: ${new Date().toISOString()}`
  }
  async function signInWallet(address, message, signature) {
    const n = String(message || '').match(/^Nonce: ([0-9a-f]{24})$/m)?.[1]
    if (!n || !nonces.has(n) || nonces.get(n) < Date.now() || !String(message).includes(` at ${host}\n`)) throw new Error('This sign-in request expired. Try again.')
    nonces.delete(n)
    const addr = getAddress(address)
    if (!(await walletSigned(addr, message, signature))) throw new Error('That signature doesn’t match the wallet.')
    const w = addr.toLowerCase()
    let u = db.get('SELECT * FROM users WHERE wallet = ?', w)
    if (!u) { db.run('INSERT INTO users (created, wallet) VALUES (?,?)', now(), w); u = db.get('SELECT * FROM users WHERE wallet = ?', w) }
    return { user: u, token: newSession(u.id) }
  }

  // ---- X sign-in (OAuth 2.0 with PKCE), on when X_CLIENT_ID is set ----
  const xOn = () => !!process.env.X_CLIENT_ID
  function xStart(next) {
    for (const [k, v] of oauth) if (v.exp < Date.now()) oauth.delete(k)
    if (oauth.size > 5000) throw new Error('Too many sign-ins at once. Try again in a minute.')
    const state = randomBytes(16).toString('base64url'), verifier = randomBytes(32).toString('base64url')
    oauth.set(state, { verifier, next, exp: Date.now() + 10 * 60_000 })
    const q = new URLSearchParams({ response_type: 'code', client_id: process.env.X_CLIENT_ID, redirect_uri: `${cfg.BASE_URL}/auth/x/callback`, scope: 'users.read tweet.read', state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' })
    return `https://x.com/i/oauth2/authorize?${q}`
  }
  async function xFinish(code, state, current) {
    const o = oauth.get(state); oauth.delete(state)
    if (!o || o.exp < Date.now()) throw new Error('This sign-in request expired. Try again.')
    const headers = { 'content-type': 'application/x-www-form-urlencoded' }
    if (process.env.X_CLIENT_SECRET) headers.authorization = 'Basic ' + Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64')
    const t = await (await fetch('https://api.x.com/2/oauth2/token', { method: 'POST', headers, body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: `${cfg.BASE_URL}/auth/x/callback`, code_verifier: o.verifier, client_id: process.env.X_CLIENT_ID }), signal: AbortSignal.timeout(15000) })).json()
    if (!t.access_token) throw new Error('X didn’t confirm the sign-in.')
    const me = (await (await fetch('https://api.x.com/2/users/me', { headers: { authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(15000) })).json()).data
    if (!me?.username) throw new Error('X didn’t share the account name.')
    const handle = '@' + me.username
    // Already signed in with a wallet: attach the handle to that account instead of making a new one.
    // Accounts are matched by X's permanent account id, never by handle: handles get renamed and reused.
    let u = current || db.get('SELECT * FROM users WHERE x_id = ?', me.id)
    if (u) {
      // This X account and handle now belong to this Qalibre account only.
      db.run('UPDATE users SET x_handle = NULL, x_id = NULL, x_name = NULL WHERE (x_id = ? OR x_handle = ? COLLATE NOCASE) AND id != ?', me.id, handle, u.id)
      db.run('UPDATE users SET x_handle = ?, x_name = ?, x_id = ? WHERE id = ?', handle, me.name, me.id, u.id)
    }
    else {
      db.run('UPDATE users SET x_handle = NULL WHERE x_handle = ? COLLATE NOCASE', handle) // an old holder of a reused handle
      db.run('INSERT INTO users (created, x_handle, x_name, x_id) VALUES (?,?,?,?)', now(), handle, me.name, me.id); u = db.get('SELECT * FROM users WHERE x_id = ?', me.id)
    }
    return { user: db.get('SELECT * FROM users WHERE id = ?', u.id), token: current ? current.token : newSession(u.id), next: o.next }
  }

  // ---- claiming an X handle by posting a code ----
  function claimCode(u) {
    if (u.claim_code) return u.claim_code
    const code = 'QLB-' + randomBytes(4).toString('hex').toUpperCase()
    db.run('UPDATE users SET claim_code = ? WHERE id = ?', code, u.id)
    return code
  }
  async function claim(u, link) {
    const post = await readPost(link)
    if (post.error) throw new Error(post.error)
    if (!u.claim_code || !post.text.toUpperCase().includes(u.claim_code)) throw new Error(`That post doesn’t contain your code ${u.claim_code || ''}. Post the code exactly as shown, then paste the link to that post.`)
    const handle = '@' + post.handle
    db.run('UPDATE users SET x_handle = NULL WHERE x_handle = ? AND id != ?', handle, u.id)
    db.run('UPDATE users SET x_handle = ?, x_name = ?, claim_code = NULL WHERE id = ?', handle, post.name, u.id)
    return handle
  }

  // ---- follows, saves, notifications ----
  const endpoints = (userId) => db.all('SELECT endpoint FROM sub_users WHERE user_id = ?', userId).map((r) => r.endpoint)
  function follow(u, kind, ref, on) {
    if (!['caller', 'token'].includes(kind)) throw new Error('bad kind')
    const r = norm(kind, String(ref).slice(0, 64))
    if (kind === 'caller' && !/^@\w{1,15}$/.test(r)) throw new Error('bad handle')
    if (kind === 'token' && !/^0x[0-9a-f]{40}$/.test(r)) throw new Error('bad token')
    if (on) {
      if (db.get('SELECT count(*) n FROM user_follows WHERE user_id = ?', u.id).n >= 300) throw new Error('You follow 300 things already.')
      db.run('INSERT OR IGNORE INTO user_follows (user_id, kind, ref, created) VALUES (?,?,?,?)', u.id, kind, r, now())
      for (const e of endpoints(u.id)) db.run('INSERT OR IGNORE INTO follows (endpoint, kind, ref) VALUES (?,?,?)', e, kind, r)
    } else {
      db.run('DELETE FROM user_follows WHERE user_id = ? AND kind = ? AND ref = ?', u.id, kind, r)
      for (const e of endpoints(u.id)) db.run('DELETE FROM follows WHERE endpoint = ? AND kind = ? AND ref = ?', e, kind, r)
    }
  }
  function save(u, id, on) {
    const w = db.get('SELECT id FROM watches WHERE id = ?', Number(id))
    if (!w) throw new Error('no such receipt')
    if (on) db.run('INSERT OR IGNORE INTO saves (user_id, watch_id, created) VALUES (?,?,?)', u.id, w.id, now())
    else db.run('DELETE FROM saves WHERE user_id = ? AND watch_id = ?', u.id, w.id)
    // A saved receipt that is still being watched also notifies when it prints.
    for (const e of endpoints(u.id)) on ? db.run('INSERT OR IGNORE INTO follows (endpoint, kind, ref) VALUES (?,?,?)', e, 'r', String(w.id)) : db.run("DELETE FROM follows WHERE endpoint = ? AND kind = 'r' AND ref = ?", e, String(w.id))
  }
  /** Links this browser's push address to the account and copies everything the account follows onto it. */
  function linkPush(u, sub) {
    push.register(sub)
    db.run('INSERT INTO sub_users (endpoint, user_id) VALUES (?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id', sub.endpoint, u.id)
    for (const f of db.all('SELECT kind, ref FROM user_follows WHERE user_id = ?', u.id)) db.run('INSERT OR IGNORE INTO follows (endpoint, kind, ref) VALUES (?,?,?)', sub.endpoint, f.kind, f.ref)
    for (const s of db.all('SELECT watch_id FROM saves WHERE user_id = ?', u.id)) db.run("INSERT OR IGNORE INTO follows (endpoint, kind, ref) VALUES (?,'r',?)", sub.endpoint, String(s.watch_id))
  }
  const pushOn = (u) => endpoints(u.id).length > 0

  // ---- what the pages need ----
  const follows = (u) => new Set(db.all('SELECT kind, ref FROM user_follows WHERE user_id = ?', u.id).map((f) => `${f.kind}:${f.ref}`))
  const saved = (u) => new Set(db.all('SELECT watch_id FROM saves WHERE user_id = ?', u.id).map((s) => s.watch_id))
  function feed(u) {
    const f = db.all('SELECT kind, ref FROM user_follows WHERE user_id = ?', u.id)
    const callers = f.filter((x) => x.kind === 'caller').map((x) => x.ref), tokens = f.filter((x) => x.kind === 'token').map((x) => x.ref)
    const conds = [], args = []
    if (callers.length) { conds.push(`(src = 'x' AND lower(caller) IN (${callers.map(() => '?').join(',')}))`); args.push(...callers) }
    if (tokens.length) { conds.push(`lower(token) IN (${tokens.map(() => '?').join(',')})`); args.push(...tokens) }
    const mine = u.x_handle ? db.all("SELECT * FROM watches WHERE src = 'x' AND lower(caller) = lower(?) ORDER BY id DESC LIMIT 30", u.x_handle) : []
    return {
      feed: conds.length ? db.all(`SELECT * FROM watches WHERE status != 'failed' AND (${conds.join(' OR ')}) ORDER BY id DESC LIMIT 40`, ...args) : [],
      saved: db.all("SELECT w.* FROM saves s JOIN watches w ON w.id = s.watch_id WHERE s.user_id = ? ORDER BY s.created DESC LIMIT 40", u.id),
      callers, tokens: tokens.map((t) => ({ address: t, symbol: db.get('SELECT symbol FROM tokens WHERE address = ? COLLATE NOCASE', t)?.symbol || '?' })),
      mine, pushOn: pushOn(u),
    }
  }
  function suggestions() {
    return {
      callers: db.all("SELECT caller, count(*) n FROM watches WHERE src = 'x' GROUP BY lower(caller) ORDER BY n DESC, max(id) DESC LIMIT 9").map((r) => r.caller),
      tokens: db.all("SELECT token address, symbol, count(*) n FROM watches WHERE status != 'failed' GROUP BY lower(token) ORDER BY n DESC, max(id) DESC LIMIT 9"),
    }
  }
  const onboarded = (u) => db.run('UPDATE users SET onboarded = 1 WHERE id = ?', u.id)
  const claimedBy = (handle) => db.get('SELECT id FROM users WHERE x_handle = ? COLLATE NOCASE', handle)

  // ---- passkey ----
  // A passkey person starts with no wallet or X link; their Qali's account is recorded in the wanderers table.
  // A new person. On the Turso replica a write runs on the primary, so last_insert_rowid() on the local copy is wrong:
  // take the id the insert returns, and if that is missing, find the row again by a one-off tag.
  const newUser = () => {
    const r = db.get('INSERT INTO users (created) VALUES (?) RETURNING id', now())
    if (r?.id && db.get('SELECT 1 FROM users WHERE id = ?', r.id)) return r.id
    const tag = 'new:' + randomBytes(12).toString('hex')
    db.run('INSERT INTO users (created, claim_code) VALUES (?, ?)', now(), tag)
    const u = db.get('SELECT id FROM users WHERE claim_code = ?', tag)
    db.run('UPDATE users SET claim_code = NULL WHERE id = ?', u.id)
    return u.id
  }
  const startSession = (userId) => newSession(userId)

  return { newUser, startSession, session, cookie, signOut, walletMessage, signInWallet, xOn, xStart, xFinish, claimCode, claim, follow, save, linkPush, pushOn, follows, saved, feed, suggestions, onboarded, claimedBy }
}
