// The X reply bot. Someone tags the account under a call; it prints the receipt as a reply, then
// replies again in the same thread when the call is checked. It only ever answers people who tagged it.
//
// Uses the X API with the account's own keys (OAuth 1.0a). Reading your own mentions is the cheapest
// read X sells, and a reply to someone who summoned you is the cheapest write. Replies carry the
// receipt as an image and no link in the text, because X charges many times more for a post with a URL.
// Spend is capped by X_DAILY_REPLIES and a per-person daily limit.

import { createHmac, randomBytes } from 'node:crypto'
import { receiptCard } from './card.js'
import { judge, VERDICT } from './verdict.js'
import { balanceOf } from './chain.js'

const API = 'https://api.x.com'
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())

/** The OAuth 1.0a Authorization header for one request. Query parameters are signed; JSON and multipart bodies are not. */
export function oauthHeader(method, url, keys, nonce = randomBytes(16).toString('hex'), ts = Math.floor(Date.now() / 1000)) {
  const u = new URL(url)
  const o = { oauth_consumer_key: keys.key, oauth_nonce: nonce, oauth_signature_method: 'HMAC-SHA1', oauth_timestamp: String(ts), oauth_token: keys.token, oauth_version: '1.0' }
  const params = [...Object.entries(o), ...u.searchParams.entries()].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1))
  const base = [method.toUpperCase(), enc(u.origin + u.pathname), enc(params.map(([k, v]) => `${k}=${v}`).join('&'))].join('&')
  o.oauth_signature = createHmac('sha1', `${enc(keys.secret)}&${enc(keys.tokenSecret)}`).update(base).digest('base64')
  return 'OAuth ' + Object.entries(o).map(([k, v]) => `${enc(k)}="${enc(v)}"`).join(', ')
}

/** Which post a mention is asking about: a post linked in it, else the post it replies to, else none. */
export function targetOf(m) {
  for (const u of m.entities?.urls || []) {
    const id = String(u.expanded_url || '').match(/(?:x|twitter)\.com\/\w+\/status\/(\d+)/i)?.[1]
    if (id && id !== m.id) return id
  }
  return m.referenced_tweets?.find((r) => r.type === 'replied_to' || r.type === 'quoted')?.id || null
}

const fmt = (n) => Number(n).toLocaleString('en-US')
const quote = (s) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > 90 ? t.slice(0, 88) + '…' : t }

/** The first reply: what was called, where it was pinned, and when it gets checked. No links. */
export function openText(w, nowSec = Math.floor(Date.now() / 1000)) {
  const head = `Receipt #${w.id} · $${w.symbol} · ${w.caller}\n“${quote(w.claim)}”\n\nPinned at block ${fmt(w.lock_block)}, the second it was posted.`
  if (w.status === 'done') return `${head}\nIts time was already up, so it’s checked: ${VERDICT[w.verdict]}.`
  const hrs = Math.max(1, Math.round((w.due - nowSec) / 3600))
  return `${head}\nI’ll be back in this thread in ${hrs < 48 ? `${hrs} hour${hrs === 1 ? '' : 's'}` : `${Math.round(hrs / 24)} days`} with the verdict.`
}

/** The second reply, once the call is checked. */
export function doneText(w, j) {
  const facts = j.facts.slice(0, 3).map(([k, v]) => `· ${k}: ${v}`).join('\n')
  return `${VERDICT[j.verdict]}. Receipt #${w.id}, $${w.symbol}\n${facts}\n\nRead from Robinhood Chain at block ${fmt(w.check_block)}.`
}

export function xbot(db, eng, cfg) {
  const keys = { key: process.env.X_API_KEY, secret: process.env.X_API_SECRET, token: process.env.X_ACCESS_TOKEN, tokenSecret: process.env.X_ACCESS_SECRET }
  const on = process.env.X_BOT_ON === '1' && Object.values(keys).every(Boolean)
  const DAILY = Number(process.env.X_DAILY_REPLIES || 40)
  // Tags a day, by tier, the way Larpcheck does it: a free taste for everyone, more for people who link
  // their X account on Qalibre, the most for QLB holders (once QLB_TOKEN is set). The daily cap still rules.
  const TIERS = { free: Number(process.env.X_FREE || 2), linked: Number(process.env.X_LINKED || 8), holder: Number(process.env.X_HOLDER || 25) }
  const QLB = process.env.QLB_TOKEN, QLB_MIN = BigInt(process.env.QLB_MIN || '0')

  db.run(`CREATE TABLE IF NOT EXISTS xbot (mention_id TEXT PRIMARY KEY, author TEXT, target TEXT, watch_id INTEGER, open_reply TEXT, done_reply TEXT, note TEXT, created INTEGER NOT NULL)`)
  db.run(`CREATE TABLE IF NOT EXISTS xnames (id TEXT PRIMARY KEY, handle TEXT NOT NULL)`)
  db.run(`CREATE TABLE IF NOT EXISTS xspend (day TEXT PRIMARY KEY, replies INTEGER NOT NULL DEFAULT 0)`)

  const day = () => new Date().toISOString().slice(0, 10)
  const spent = () => db.get('SELECT replies FROM xspend WHERE day = ?', day())?.replies || 0
  const count = () => db.run('INSERT INTO xspend (day, replies) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET replies = replies + 1', day())

  async function call(method, path, { query, json, form } = {}) {
    const url = `${API}${path}${query ? '?' + new URLSearchParams(query) : ''}`
    const headers = { authorization: oauthHeader(method, url, keys), 'user-agent': 'qalibre-bot' }
    let body
    if (json) { headers['content-type'] = 'application/json'; body = JSON.stringify(json) }
    if (form) body = form
    const r = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(20000) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) {
      // Out of credit or blocked: remember it, so /api/status shows the problem before anyone notices silence.
      const err = `X ${r.status} ${path} ${JSON.stringify(j).slice(0, 200)}`
      if (r.status === 402 || r.status === 403 || r.status === 429 || /credit|spend|cap/i.test(err)) { db.meta('xbot_error', `${new Date().toISOString()} ${err}`); console.log('XBOT NEEDS ATTENTION:', err) }
      throw new Error(err)
    }
    if (method === 'POST' && path === '/2/tweets') db.meta('xbot_error', '')
    return j
  }

  async function me() {
    let id = db.meta('xbot_user')
    if (!id) { id = (await call('GET', '/2/users/me')).data.id; db.meta('xbot_user', id) }
    return id
  }

  async function reply(toId, text, w, j) {
    if (spent() >= DAILY) throw new Error('daily reply cap reached')
    let media
    try {
      const png = await receiptCard(w, j, cfg.BASE_URL)
      const form = new FormData()
      form.append('media', new Blob([png], { type: 'image/png' }), 'receipt.png')
      form.append('media_category', 'tweet_image')
      media = (await call('POST', '/2/media/upload', { form })).data?.id
    } catch (e) { console.log('xbot image failed', e.message) }
    const r = await call('POST', '/2/tweets', { json: { text, reply: { in_reply_to_tweet_id: toId }, ...(media ? { media: { media_ids: [media] } } : {}) } })
    count()
    return r.data.id
  }

  /** The Qalibre account behind an X account id, if it linked its X. Accounts that signed in with X carry the
   *  id. Handles claimed with a posted code are matched by name, looked up once (one paid user read) and kept. */
  async function linkedUser(authorId, lookup) {
    const byId = db.get('SELECT * FROM users WHERE x_id = ?', authorId)
    if (byId || !lookup) return byId || null
    let handle = db.get('SELECT handle FROM xnames WHERE id = ?', authorId)?.handle
    if (!handle) {
      const u = (await call('GET', `/2/users/${authorId}`).catch(() => null))?.data
      if (!u?.username) return null
      handle = '@' + u.username
      db.run('INSERT OR REPLACE INTO xnames (id, handle) VALUES (?, ?)', authorId, handle)
    }
    const u = db.get('SELECT * FROM users WHERE x_handle = ? COLLATE NOCASE', handle)
    if (u && !u.x_id) db.run('UPDATE users SET x_id = ? WHERE id = ?', authorId, u.id)
    return u || null
  }

  /** How many tags a day this person gets. */
  async function allowance(authorId, usedToday) {
    if (usedToday < TIERS.free) return { tier: 'free', max: TIERS.free } // no lookups needed yet
    const u = await linkedUser(authorId, true)
    if (!u) return { tier: 'free', max: TIERS.free }
    if (QLB && u.wallet) {
      const bal = await balanceOf(QLB, u.wallet).catch(() => 0n)
      if (bal > 0n && bal >= QLB_MIN) return { tier: 'holder', max: TIERS.holder }
    }
    return { tier: 'linked', max: TIERS.linked }
  }

  /** New mentions: work out the post each one points at, print its receipt and reply. */
  async function mentions() {
    const uid = await me()
    const since = db.meta('xbot_since')
    // No user expansion: X bills each user object as a separate read. People are told apart by account id.
    // On the very first run, start from this moment, so old tags are never answered.
    if (!since) { db.meta('xbot_since', String((BigInt(Date.now()) - 1288834974657n) << 22n)); return }
    const query = { max_results: '50', since_id: since, 'tweet.fields': 'author_id,referenced_tweets,entities,created_at' }
    const r = await call('GET', `/2/users/${uid}/mentions`, { query })
    const list = (r.data || []).reverse() // oldest first
    for (const m of list) {
      db.meta('xbot_since', m.id)
      if (m.author_id === uid || db.get('SELECT 1 FROM xbot WHERE mention_id = ?', m.id)) continue
      const author = m.author_id
      const target = targetOf(m)
      const save = (watch, note, open = null) => db.run('INSERT OR IGNORE INTO xbot (mention_id, author, target, watch_id, open_reply, note, created) VALUES (?,?,?,?,?,?,?)', m.id, author, target, watch, open, note, Math.floor(Date.now() / 1000))
      if (!target) { save(null, 'no target'); continue }
      const today = db.get("SELECT count(*) n FROM xbot WHERE author = ? AND open_reply IS NOT NULL AND created > ?", author, Math.floor(Date.now() / 1000) - 86400).n
      if (spent() >= DAILY || today >= (await allowance(author, today)).max) { save(null, 'over limit'); continue }
      const res = await eng.fromX(`https://x.com/i/status/${target}`).catch((e) => ({ error: e.message }))
      if (!res.id) { save(null, res.need ? 'no token' : 'unreadable'); continue } // stay quiet: a failed tag costs nothing
      const w = db.get('SELECT * FROM watches WHERE id = ?', res.id)
      const id = await reply(m.id, openText(w), w, w.status === 'done' ? judge(w) : null).catch((e) => { console.log('xbot reply failed', e.message); return null })
      save(w.id, id ? 'opened' : 'reply failed', id)
    }
  }

  /** Calls that were checked since the bot opened them: reply in the same thread with the verdict. */
  async function verdicts() {
    const due = db.all(`SELECT x.mention_id, x.open_reply, w.* FROM xbot x JOIN watches w ON w.id = x.watch_id
      WHERE x.open_reply IS NOT NULL AND x.done_reply IS NULL AND w.status = 'done' AND w.check_time > x.created LIMIT 10`)
    for (const row of due) {
      if (spent() >= DAILY) return
      let id = null
      try { const j = judge(row); id = await reply(row.open_reply, doneText(row, j), row, j) } catch (e) { console.log('xbot verdict failed', row.id, e.message) }
      // Mark it either way, so one bad row can never make the bot reply twice or stall the others.
      db.run('UPDATE xbot SET done_reply = ? WHERE mention_id = ?', id || 'failed', row.mention_id)
    }
  }

  const status = () => ({ on, replies_today: spent(), daily_cap: DAILY, tiers: TIERS, holder_tier: !!QLB, problem: db.meta('xbot_error') || null })
  return { on, status, tick: async () => { await mentions(); await verdicts() } }
}
