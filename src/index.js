// Qalibre server: the site where calls from X are pasted and checked, the indexer, the live watcher,
// and the optional Telegram bot, in one process.
import { aiOn } from './claims.js'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { open } from './db.js'
import { engine } from './engine.js'
import { pusher } from './push.js'
import { poll, send, tg, buttons, esc as tgEsc } from './telegram.js'
import { head, rpc, isContract } from './chain.js'
import { judge } from './verdict.js'
import { home, receiptPage, roll, notFound, tokenPage, callerPage, creatorPage, needToken, pasteError, board, howPage, faqPage, devPage, errorPage, legalPage, signinPage, welcomePage, feedPage, settingsPage } from './pages.js'
import { accounts } from './accounts.js'
import { receiptCard } from './card.js'
import { api } from './api.js'
import { xbot } from './xbot.js'
import { passkeys } from './passkeys.js'
import { scouts } from './scout.js'
import { catches } from './catches.js'
import { explorer } from './explore.js'
import { places } from './places.js'
import { discovery } from './discover.js'
import { founders } from './founders.js'
import { journey } from './journey.js'
import { createHash } from 'node:crypto'
import { postcardCard, pageCard } from './share.js'
const cardCache = new Map()
import { homePage as wanderHome, buildersPage, faqPage as wanderFaq, startPage, myPage, postcard, postcardPage, todayPage, explorersPage, goPage, postcardText, placePage, badge, row, passStamp, lostPage, WANDER_V } from './wander-site.js'

const cfg = {
  BASE_URL: process.env.BASE_URL || 'http://127.0.0.1:8787',
  BOT_USERNAME: process.env.BOT_USERNAME || 'QalibreBot',
  GITHUB_URL: 'https://github.com/qalibrehq/qalibre',
}
const db = open()
const push = pusher(db, cfg.BASE_URL)
const eng = engine(db, cfg, push)
const pub = api(db, cfg.BASE_URL)
const bot = xbot(db, eng, cfg)
cfg.XBOT_ON = bot.on
const acct = accounts(db, push, cfg)
// Qalibre Wanderer (passkey sign-in and your own Qali). On by default; set WANDERER_ON=0 to turn it off.
const WANDER = process.env.WANDERER_ON !== '0'
const nf = (env, why) => (WANDER ? lostPage(why) : notFound(env, why))
const pk = passkeys(db, cfg)
db.run('CREATE TABLE IF NOT EXISTS wanderers (user_id INTEGER PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL UNIQUE, validator TEXT NOT NULL, created INTEGER NOT NULL)')
try { db.run("ALTER TABLE wanderers ADD COLUMN scarf TEXT NOT NULL DEFAULT 'sunset'") } catch {} // older databases
const SCARVES = ['sunset', 'cherry', 'meadow', 'lagoon', 'plum', 'gold']
const sc = WANDER ? scouts(db) : null
// Qali also discovers places that are not tokens: new apps and collections, read from the chain (discover.js).
const dc = WANDER ? discovery(db) : null
if (WANDER) sc.usePlaces(dc)
if (WANDER) setTimeout(() => sc.fillNames().catch((e) => console.log('fill names failed', e.message)), 30_000)
// Qali's visits run on Robinhood Chain testnet until mainnet is switched on. Off until QALI_PASSPORT is set.
const QCHAIN = process.env.WANDERER_CHAIN === 'mainnet' ? { id: 4663, rpc: 'https://rpc.mainnet.chain.robinhood.com', explorer: 'https://explorer.chain.robinhood.com' } : { id: 46630, rpc: process.env.EXPLORE_RPC || 'https://rpc.testnet.chain.robinhood.com', explorer: 'https://explorer.testnet.chain.robinhood.com' }
const rk = process.env.QALI_RELAYER_KEY ? (process.env.QALI_RELAYER_KEY.startsWith('0x') ? process.env.QALI_RELAYER_KEY : '0x' + process.env.QALI_RELAYER_KEY) : null
const pl = WANDER ? places(db, { rpc: QCHAIN.rpc, chainId: QCHAIN.id, trips: process.env.QALI_TRIPS || null, relayerKey: rk, host: new URL(cfg.BASE_URL).host, avoid: [process.env.QALI_PASSPORT] }) : null
// An address with no code is a person's wallet, not a place Qali can visit. A failed read is not taken as a wallet.
const WALLET = 'That address is a wallet, not a token, app or collection. Paste the address of the place itself.'
const isWallet = async (a) => { try { const c = await rpc(['eth_getCode', [a, 'latest']]); return typeof c === 'string' && !isContract(c) } catch { return false } }
// After the first stamp: milestone returns, streaks, the early-finders ranking and picking where Qali goes next.
const jr = WANDER ? journey(db, { scouts: sc }) : null
// Explorers catch what Qali missed, with a transaction as proof; every Qali then reads those catches on every visit.
const ck = WANDER ? catches(db, { scouts: sc }) : null
if (WANDER) sc.useCatches(ck)
const ex = WANDER ? explorer(db, { rpc: QCHAIN.rpc, chainId: QCHAIN.id, passport: process.env.QALI_PASSPORT || null, trips: process.env.QALI_TRIPS || null, claimed: (t) => pl.get(t), journey: jr, relayerKey: rk, secret: process.env.QALI_TRIP_SECRET || (rk && createHash('sha256').update('qali-trip-secret:' + rk).digest('hex')), scouts: sc }) : null
const fd = WANDER ? founders(db, { practice: QCHAIN.id === 46630 }) : null
let wanderJs = null
const wanderBundle = () => (wanderJs ??= readFileSync(new URL('../assets/wanderer.js', import.meta.url)))
// Only same-site paths are allowed as a place to return to after signing in.
const safeNext = (n) => (/^\/(?!\/)[\w\-/@.?=&%]*$/.test(n || '') ? n : '/home')

// ---- web ----------------------------------------------------------------------
let cachedHead = { at: 0, block: 0 }

// Each check reads the chain for a few seconds, so one visitor gets 20 new checks an hour.
const quota = new Map()
// The visitor's address for rate limits. Render sits behind Cloudflare, which writes the real address
// into CF-Connecting-IP / True-Client-IP and overwrites any value a visitor sends. Without those, the first
// X-Forwarded-For entry is the visitor as Render saw it (the later entries are Render's own proxies, which rotate).
const clientIp = (req) => String(req.headers['cf-connecting-ip'] || req.headers['true-client-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || '').trim()
// Forget visitors whose hour is up, so the limiter's memory stays small.
setInterval(() => { const t = Date.now(); for (const [k, v] of quota) if (!v.some((x) => t - x < 3_600_000)) quota.delete(k) }, 10 * 60_000).unref()
const allowed = (ip, max = 20) => {
  const t = Date.now(), list = (quota.get(ip) || []).filter((x) => t - x < 3_600_000)
  if (list.length >= max) return false
  list.push(t); quota.set(ip, list)
  return true
}
const SW = `// Qalibre notifications
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(d.title || 'Qalibre', { body: d.body || '', icon: '/brand/icon-192.png', tag: d.tag, renotify: true, data: { url: d.url || '/' } }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.openWindow(e.notification.data.url))
})
`
const MANIFEST = JSON.stringify({
  name: 'Qalibre', short_name: 'Qalibre', description: 'The track record for crypto calls.', start_url: '/', display: 'standalone',
  background_color: '#EDE6D9', theme_color: '#EDE6D9',
  icons: [{ src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
})
const json = (req) => new Promise((resolve) => {
  let b = ''
  req.on('data', (c) => { b += c; if (b.length > 8192) req.destroy() })
  req.on('end', () => { try { resolve(JSON.parse(b)) } catch { resolve(null) } })
})
const form = (req) => new Promise((resolve) => {
  let b = ''
  req.on('data', (c) => { b += c; if (b.length > 4096) req.destroy() })
  req.on('end', () => resolve(new URLSearchParams(b)))
})
// Sent with every page: no framing by other sites, no type guessing, no full URLs leaked to other sites.
const SAFE = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  ...(cfg.BASE_URL.startsWith('https:') ? { 'strict-transport-security': 'max-age=31536000' } : {}),
}
// A stray error anywhere is logged, never allowed to take the whole site down.
process.on('unhandledRejection', (e) => console.log('unhandled', e?.stack || e))
process.on('uncaughtException', (e) => console.log('uncaught', e?.stack || e))
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const p = url.pathname
  // One public address. Visits to the onrender.com name move to it, so links, cookies and wallet sign-in
  // (whose signed message names the site) all agree. The health check and keep-alive stay on either name.
  const canon = new URL(cfg.BASE_URL).host
  if (/\.onrender\.com$/i.test(req.headers.host || '') && !canon.endsWith('.onrender.com') && p !== '/api/health') {
    res.writeHead(301, { location: `${cfg.BASE_URL}${req.url}`, ...SAFE }); return res.end()
  }
  // Pages carry their styles inline, so they compress about five to one.
  const html = (body, status = 200) => {
    const h = { 'content-type': 'text/html; charset=utf-8', vary: 'accept-encoding', ...SAFE }
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { res.writeHead(status, { ...h, 'content-encoding': 'gzip' }); return res.end(gzipSync(body, { level: 6 })) }
    res.writeHead(status, h); res.end(body)
  }
  const user = acct.session(req)
  const env = user ? { ...cfg, user, follows: acct.follows(user), saved: acct.saved(user) } : cfg
  const ip = clientIp(req)
  const go = (location, cookie) => { res.writeHead(303, cookie ? { location, 'set-cookie': cookie } : { location }); res.end() }
  const out = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
  const mustSignIn = () => go(`/signin?next=${encodeURIComponent(p + url.search)}`)
  try {
    if (p === '/api/health') return res.end('ok')
    if (p === '/api/status') return out(200, { ok: true, ai_reader: aiOn(), bot: bot.status() })
    if (p.startsWith('/api/v1/')) {
      const h = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' }
      if (!allowed('v:' + ip, 600)) { res.writeHead(429, h); return res.end(JSON.stringify({ error: 'Too many requests. The limit is 600 an hour.' })) }
      const m = p.match(/^\/api\/v1\/(token|caller|receipt)\/([^/]+)$/)
      const r = !m ? { status: 404, body: { error: 'Unknown endpoint. See /developers.' } }
        : m[1] === 'token' ? pub.token(m[2]) : m[1] === 'caller' ? pub.caller(decodeURIComponent(m[2])) : pub.receipt(m[2])
      res.writeHead(r.status, h); return res.end(JSON.stringify(r.body, null, 2))
    }
    if (p === '/api/head') {
      if (Date.now() - cachedHead.at > 4000) cachedHead = { at: Date.now(), block: await head() }
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'max-age=4' })
      return res.end(JSON.stringify({ block: cachedHead.block }))
    }
    const brand = p.match(/^\/brand\/(avatar|og|x-header|telegram-intro|icon-180|icon-192|icon-512)\.png$/)
    if (brand) {
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' })
      return res.end(readFileSync(new URL(`../assets/brand/${brand[1]}.png`, import.meta.url)))
    }
    if (p === '/sw.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }); return res.end(SW) }
    if (p === '/manifest.webmanifest') { res.writeHead(200, { 'content-type': 'application/manifest+json' }); return res.end(MANIFEST) }
    if (p === '/api/push/key') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ key: push.key })) }
    if (p === '/api/follow' && req.method === 'POST') {
      const b = await json(req)
      try {
        if (!allowed('f:' + ip, 120)) throw new Error('slow down')
        push.follow(b?.sub, b?.kind, b?.ref, !!b?.on)
        res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":true}')
      } catch (e) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: false, error: e.message })) }
    }
    // ---- accounts ----
    if (p === '/signin') return user ? go(safeNext(url.searchParams.get('next'))) : html(signinPage(env, { next: safeNext(url.searchParams.get('next')), xOn: acct.xOn() }))
    if (p === '/api/auth/nonce') { if (!allowed('a:' + ip, 60)) return out(429, { ok: false }); return out(200, { message: acct.walletMessage() }) }
    if (p === '/api/auth/wallet' && req.method === 'POST') {
      if (!allowed('a:' + ip, 60)) return out(429, { ok: false, error: 'Too many tries. Wait a few minutes.' })
      const b = await json(req)
      try {
        const r = await acct.signInWallet(b?.address, b?.message, b?.signature)
        res.setHeader('set-cookie', acct.cookie(r.token))
        return out(200, { ok: true, next: r.user.onboarded ? safeNext(b?.next) : '/welcome' })
      } catch (e) { return out(400, { ok: false, error: e.message }) }
    }
    if (p === '/auth/x') return acct.xOn() ? go(acct.xStart(safeNext(url.searchParams.get('next')))) : html(nf(env), 404)
    if (p === '/auth/x/callback') {
      try {
        const r = await acct.xFinish(url.searchParams.get('code'), url.searchParams.get('state'), user)
        return go(r.user.onboarded ? safeNext(r.next) : '/welcome', acct.cookie(r.token))
      } catch (e) { return html(signinPage(env, { xOn: acct.xOn(), error: e.message }), 400) }
    }
    if (p === '/signout' && req.method === 'POST') { if (user) acct.signOut(user.token); return go('/', acct.cookie('', 0)) }
    if (p === '/welcome') return user ? html(welcomePage(env, acct.suggestions(), acct.claimCode(user))) : mustSignIn()
    if (p === '/home') return user ? html(feedPage(env, acct.feed(user), ['saved', 'mine'].includes(url.searchParams.get('tab')) ? url.searchParams.get('tab') : 'feed')) : mustSignIn()
    if (p === '/settings') {
      if (!user) return mustSignIn()
      const claimed = url.searchParams.get('claimed')
      return html(settingsPage(env, { code: acct.claimCode(user), pushOn: acct.pushOn(user), xOn: acct.xOn(), msg: claimed ? `${claimed} is now verified as yours.` : '' }))
    }
    if (p === '/claim' && req.method === 'POST') {
      if (!user) return mustSignIn()
      const link = ((await form(req)).get('u') || '').trim()
      try {
        if (!allowed('c:' + ip, 20)) throw new Error('Too many tries. Wait a little and try again.')
        return go(`/settings?claimed=${encodeURIComponent(await acct.claim(user, link))}`)
      } catch (e) { return html(settingsPage(env, { code: acct.claimCode(user), pushOn: acct.pushOn(user), xOn: acct.xOn(), error: e.message }), 400) }
    }
    if (WANDER && p.startsWith('/api/passkey/') && req.method === 'POST') {
      if (!allowed('pk:' + ip, 60)) return out(429, { error: 'Too many tries. Wait a minute.' })
      const b = (await json(req)) || {}
      try {
        if (p === '/api/passkey/register/options') return out(200, await pk.registerOptions(b))
        if (p === '/api/passkey/login/options') return out(200, await pk.loginOptions())
        const r = p === '/api/passkey/register/verify' ? await pk.registerVerify(b, acct.newUser)
          : p === '/api/passkey/login/verify' ? await pk.loginVerify(b, acct.newUser) : null
        if (!r) return out(404, { error: 'unknown' })
        const ok = r.verified || r.verification?.verified
        const { userId, ...body } = r
        res.writeHead(200, { 'content-type': 'application/json', ...(ok ? { 'set-cookie': acct.cookie(acct.startSession(userId)) } : {}) })
        return res.end(JSON.stringify(body))
      } catch (e) { return out(400, { verified: false, verification: { verified: false }, error: String(e.message).slice(0, 200) }) }
    }
    if (WANDER && p === '/api/wanderer/me') {
      if (!user) return out(401, { error: 'Sign in first.' })
      if (req.method === 'POST') {
        const b = (await json(req)) || {}
        const name = String(b.name || '').trim().slice(0, 24) || 'Qali'
        const scarf = SCARVES.includes(b.scarf) ? b.scarf : null
        if (!/^0x[0-9a-fA-F]{40}$/.test(b.address || '') || typeof b.validator !== 'string' || b.validator.length > 4000) return out(400, { error: 'Bad request.' })
        const had = db.get('SELECT * FROM wanderers WHERE user_id = ?', user.id)
        if (had && had.address.toLowerCase() !== b.address.toLowerCase()) return out(409, { error: 'You already have a Qali.' })
        if (!had) db.run('INSERT INTO wanderers (user_id, name, address, validator, created, scarf) VALUES (?,?,?,?,?,?)', user.id, name, b.address, b.validator, Math.floor(Date.now() / 1000), scarf || 'sunset')
        else db.run('UPDATE wanderers SET name = ?, scarf = COALESCE(?, scarf) WHERE user_id = ?', name, scarf, user.id)
      }
      const w = db.get('SELECT name, address, created, scarf FROM wanderers WHERE user_id = ?', user.id)
      return out(200, { wanderer: w || null })
    }
    // Pages link /wanderer.js?v=<hash of the file>, so browsers keep it until a deploy changes it.
    if (WANDER && p === '/wanderer.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': url.searchParams.get('v') === WANDER_V ? 'public, max-age=31536000, immutable' : 'no-cache' }); return res.end(wanderBundle()) }
    if (WANDER && p === '/api/wanderer/scarf' && req.method === 'POST') {
      if (!user) return out(401, { error: 'Sign in first.' })
      const b = (await json(req)) || {}
      if (!SCARVES.includes(b.scarf)) return out(400, { error: 'Pick one of the scarves.' })
      if (!db.get('SELECT 1 FROM wanderers WHERE user_id = ?', user.id)) return out(404, { error: 'Make your Qali first.' })
      db.run('UPDATE wanderers SET scarf = ? WHERE user_id = ?', b.scarf, user.id)
      return out(200, { scarf: b.scarf })
    }
    if (WANDER && p === '/api/qali/plan') {
      if (!user) return out(401, { error: 'Sign in first.' })
      const w = db.get('SELECT validator FROM wanderers WHERE user_id = ?', user.id)
      if (!w) return out(404, { error: 'Make your Qali first.' })
      if (!ex.on) return out(503, { error: 'Exploring opens soon.' })
      return out(200, { ...ex.plan(user.id), rpc: QCHAIN.rpc, validator: w.validator })
    }
    if (WANDER && p === '/api/qali/explore' && req.method === 'POST') {
      if (!user) return out(401, { error: 'Sign in first.' })
      const w = db.get('SELECT address FROM wanderers WHERE user_id = ?', user.id)
      if (!w) return out(404, { error: 'Make your Qali first.' })
      const b = (await json(req)) || {}
      if (typeof b.permission !== 'string' || b.permission.length > 20000) return out(400, { error: 'Bad request.' })
      try { const r = await ex.permit(user.id, w.address, b.permission); fd.started(user.id, Math.floor(Date.now() / 1000), r.until); return out(200, r) } catch (e) { return out(400, { error: e.message }) }
    }
    if (WANDER && p === '/api/qali/rest' && req.method === 'POST') {
      if (!user) return out(401, { error: 'Sign in first.' })
      ex.stop(user.id)
      fd.stopped(user.id)
      return out(200, { ok: true })
    }
    if (WANDER && p === '/api/qali/send' && req.method === 'POST') {
      if (!user) return out(401, { error: 'Sign in first.' })
      const w = db.get('SELECT scarf FROM wanderers WHERE user_id = ?', user.id)
      if (!w) return out(404, { error: 'Make your Qali first.' })
      const b = (await json(req)) || {}
      if (!/^0x[0-9a-fA-F]{40}$/.test(String(b.address || '').trim())) return out(400, { error: 'That is not a token address. It starts with 0x and has 40 letters and numbers after it.' })
      if (!allowed('send:' + user.id, 30)) return out(429, { error: 'Qali needs a rest. Try again in a little while.' })
      try {
        const s = await sc.send(user.id, String(b.address).trim())
        if (s.go) jr.like(user.id, s) // a place someone chooses to send Qali to tells it what they like
        // Exploring and it passed: Qali goes in now and stamps it, as well as reporting back.
        const t = s.go && ex.active(user.id) ? await ex.visit(user.id, s).catch(() => null) : null
        const trip = t?.ok ? t : null
        return out(200, { html: postcard(s, w.scarf, { trip, explorer: QCHAIN.explorer }), row: row(s), stamp: passStamp(s, trip), token: s.token, id: s.id, visited: !!trip })
      } catch (e) { if (e.unread) return out(422, { error: e.message }); console.log('send failed', e.message); return out(502, { error: 'Qali could not read that place right now. Try again in a minute.' }) }
    }
    if (WANDER && p === '/today') return html(todayPage(sc.latest(30)))
    // Send Qali anywhere, no account: a page any app can link to, and the call it makes.
    if (WANDER && (p === '/go' || /^\/go\/0x[0-9a-fA-F]{40}$/.test(p))) return html(goPage(p.slice(4) || url.searchParams.get('a') || '', { telegram: process.env.TELEGRAM_BOT_TOKEN ? cfg.BOT_USERNAME : null }))
    if (WANDER && p === '/api/look' && req.method === 'POST') {
      const b = (await json(req)) || {}
      const a = String(b.address || '').trim()
      if (!/^0x[0-9a-fA-F]{40}$/.test(a)) return out(400, { error: 'That is not an address. It starts with 0x and has 40 letters and numbers after it.' })
      if (!allowed('look:' + ip, 15)) return out(429, { error: 'Qali needs a rest. Try again in a little while.' })
      if (await isWallet(a)) return out(400, { error: WALLET })
      try { const s = await sc.look(a); return out(200, { id: s.id, token: s.token, passed: s.go }) } catch (e) { if (e.unread) return out(422, { error: e.message }); console.log('look failed', e.message); return out(502, { error: 'Qali could not read that place right now. Try again in a minute.' }) }
    }
    if (WANDER && p === '/explorers') return html(explorersPage((() => { const n = ck.counts(); return jr.ranking(50).map((r) => ({ ...r, caught: n.get(r.user_id) || 0 })) })(), { me: user && db.get('SELECT name FROM wanderers WHERE user_id = ?', user.id) }))
    if (WANDER && p === '/api/qali/taste/forget' && req.method === 'POST') {
      if (!user) return out(401, { error: 'Sign in first.' })
      jr.forget(user.id)
      return out(200, { ok: true })
    }
    if (WANDER && p === '/api/qali/pick' && req.method === 'POST') {
      if (!user) return out(401, { error: 'Sign in first.' })
      const w = db.get('SELECT scarf FROM wanderers WHERE user_id = ?', user.id)
      if (!w) return out(404, { error: 'Make your Qali first.' })
      const b = (await json(req)) || {}
      if (!allowed('pick:' + user.id, 30)) return out(429, { error: 'Qali needs a rest. Try again in a little while.' })
      let s
      try { s = jr.pick(user.id, String(b.token || '').trim()) } catch (e) { return out(400, { error: e.message }) }
      // Exploring with trips left today: Qali goes there now. Otherwise it is the first place tomorrow.
      if (!ex.active(user.id) || ex.left(user.id) <= 0) return out(200, { later: true, token: s.token })
      jr.unpick(user.id)
      const t = await ex.visit(user.id, s).catch(() => null)
      if (!t?.ok) return out(502, { error: 'The stamp did not go through. Try again in a minute.' })
      return out(200, { html: postcard(s, w.scarf, { trip: t, explorer: QCHAIN.explorer }), stamp: passStamp(s, t), token: s.token, visited: true })
    }
    if (WANDER && /^\/place\/0x[0-9a-fA-F]{40}$/.test(p)) {
      const t = p.slice(7)
      return html(placePage(t, sc.place(t), sc.ofToken(t), { base: cfg.BASE_URL, claim: pl.get(t), creator: db.get('SELECT creator FROM tokens WHERE address = ? COLLATE NOCASE', t)?.creator || db.get("SELECT deployer FROM contracts WHERE address = ? COLLATE NOCASE AND type != 'token'", t)?.deployer || null, chain: QCHAIN, me: user && db.get('SELECT name, scarf FROM wanderers WHERE user_id = ?', user.id), catches: ck.at(t) }))
    }
    if (WANDER && /^\/badge\/(0x[0-9a-fA-F]{40}|sample)\.svg$/.test(p)) {
      const t = p.slice(7, -4)
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=600', 'access-control-allow-origin': '*' })
      return res.end(badge(t === 'sample' ? { go: true, kind: 'first' } : sc.place(t)))
    }
    if (WANDER && /^\/api\/place\/0x[0-9a-fA-F]{40}$/.test(p)) {
      const s = sc.place(p.slice(11))
      res.writeHead(s ? 200 : 404, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=120' })
      return res.end(JSON.stringify(s ? { token: s.token, symbol: s.symbol, name: s.name, checked: s.at, visit: s.kind, passed: s.go, reasons: s.reasons, notes: s.flags, facts: s.facts, url: `${cfg.BASE_URL}/place/${s.token}`, badge: `${cfg.BASE_URL}/badge/${s.token}.svg` } : { error: 'Qali has not visited this token yet.' }))
    }
    if (WANDER && (p === '/api/place/claim-message' || p === '/api/place/claim') && req.method === 'POST') {
      const b = (await json(req)) || {}
      if (!allowed('claim:' + ip, 20)) return out(429, { error: 'Too many tries. Wait a few minutes.' })
      try {
        if (p === '/api/place/claim-message') return out(200, pl.message(String(b.token || '').trim(), b))
        return out(200, { place: await pl.claim(b.message, b.signature) })
      } catch (e) { return out(400, { error: e.message }) }
    }
    if (WANDER && /^\/stamp\/[0-9a-f]{64}\.json$/.test(p)) {
      const t = '0x' + p.slice(31, 71), s = sc.place(t)
      if (!s) return out(404, { error: 'Qali has not been here.' })
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=600' })
      return res.end(JSON.stringify({ name: `Passport stamp: ${s.name || s.symbol || 'a place'}`, description: `A Qali went into ${s.name || s.symbol || 'this place'} on Robinhood Chain after every check passed, and stamped its Passport. Stamps cannot be moved.`, image: `${cfg.BASE_URL}${s.painted ? `/art/${s.id}.jpg` : `/wander/${s.scene}.webp`}`, external_url: `${cfg.BASE_URL}/place/${s.token}` }))
    }
    if (WANDER && /^\/souvenir\/[0-9a-f]{64}\.json$/.test(p)) {
      const t = '0x' + p.slice(34, 74), c = pl.get(t), s = sc.place(t)
      if (!c) return out(404, { error: 'No souvenir here.' })
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=600' })
      return res.end(JSON.stringify({ name: c.souvenir, description: `Brought home by Qali from ${s?.name || s?.symbol || 'a place'} on Robinhood Chain.`, image: `${cfg.BASE_URL}${s?.painted ? `/art/${s.id}.jpg` : `/wander/${s?.scene || 'market'}.webp`}`, external_url: `${cfg.BASE_URL}/place/${c.token}` }))
    }
    // Catch what Qali missed: a signed-in explorer shows Qali a transaction; only proof on the chain does anything.
    if (WANDER && p === '/api/place/missed' && req.method === 'POST') {
      if (!user || !db.get('SELECT 1 FROM wanderers WHERE user_id = ?', user.id)) return out(401, { error: 'Get your own Qali first, then show it.' })
      const b = (await json(req)) || {}
      const t = String(b.token || '').trim(), tx = String(b.tx || '').trim()
      if (!/^0x[0-9a-fA-F]{40}$/.test(t)) return out(400, { error: 'That place address does not look right.' })
      if (!allowed('missed:' + user.id, 10)) return out(429, { error: 'Qali needs a rest. Try again in a little while.' })
      try { const s = await ck.report(user.id, t, tx); return out(200, { id: s.id, token: s.token }) } catch (e) { return out(400, { error: e.message }) }
    }
    if (WANDER && p === '/api/place/visit' && req.method === 'POST') {
      const b = (await json(req)) || {}
      const a = String(b.address || '').trim()
      if (!/^0x[0-9a-fA-F]{40}$/.test(a)) return out(400, { error: 'That is not a token address. It starts with 0x and has 40 letters and numbers after it.' })
      if (!allowed('visit:' + ip, 8)) return out(429, { error: 'Qali needs a rest. Try again in a little while.' })
      try { const s = await sc.look(a); return out(200, { token: s.token, id: s.id }) } catch (e) { if (e.unread) return out(422, { error: e.message }); console.log('visit failed', e.message); return out(502, { error: 'Qali could not read that token right now. Try again in a minute.' }) }
    }
    if (WANDER && /^\/p\/\d+$/.test(p)) {
      const s = sc.get(Number(p.slice(3)))
      return s ? html(postcardPage(s, { me: user && db.get('SELECT name, scarf FROM wanderers WHERE user_id = ?', user.id) })) : html(nf(env), 404)
    }
    // Share cards: one per postcard, drawn on first ask and kept; the send and builders pages have their own.
    if (WANDER && /^\/card\/(p\/\d+\.(png|jpg)|(go|builders)\.png)$/.test(p)) {
      const k = p.slice(6, -4)
      let png = null
      try {
        if (k.startsWith('p/')) {
          const id = Number(k.slice(2)), s = sc.get(id)
          if (s) png = cardCache.get(id) || await postcardCard(s, sc.art(id))
          if (png) { cardCache.set(id, png); if (cardCache.size > 300) cardCache.delete(cardCache.keys().next().value) }
        } else png = await pageCard(k)
      } catch (e) { console.log('card failed', p, e.message) }
      if (!png) return go('/brand/og.png')
      // Postcard cards are JPEG (share.js), whichever name the link uses; old .png links keep working.
      res.writeHead(200, { 'content-type': k.startsWith('p/') ? 'image/jpeg' : 'image/png', 'cache-control': 'public, max-age=604800' })
      return res.end(png)
    }
    if (WANDER && /^\/art\/\d+\.jpg$/.test(p)) {
      const img = sc.art(Number(p.slice(5, -4)))
      if (!img) return go('/wander/market.webp')
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' })
      return res.end(Buffer.from(img, 'base64'))
    }
    if (WANDER && p === '/qali') {
      const w = user && db.get('SELECT name, address, created, scarf FROM wanderers WHERE user_id = ?', user.id)
      return w ? html(myPage(w, { catches: ck.count(user.id), stats: sc.stats(), latest: sc.latest(40), watch: sc.watch(user.id), mine: sc.mine(user.id), counts: sc.counts(user.id), trips: ex.trips(user.id), exploring: ex.active(user.id)?.until || 0, founder: fd.of(user.id), exploreOn: ex.on, chain: QCHAIN, taste: jr.taste(user.id), streak: jr.streak(user.id), rank: jr.rankOf(user.id), map: jr.map(user.id), picked: jr.picked(user.id), size: jr.nowSize(ex.trips(user.id).map((t) => t.token)) })) : go('/wanderer')
    }
    if (WANDER && p === '/wanderer' && user && db.get('SELECT 1 FROM wanderers WHERE user_id = ?', user.id)) return go('/qali')
    if (WANDER && p === '/wanderer') return html(startPage({ id: QCHAIN.id, rpc: QCHAIN.rpc }))
    if (WANDER && p === '/') return html(wanderHome())
    if (WANDER && p === '/builders') return html(buildersPage(sc ? sc.latest(6) : []))
    if (WANDER && p === '/faq') return html(wanderFaq())
    const wimg = WANDER && p.match(/^\/wander\/((?:film(?:-m)?\/|live\/[a-z]+\/)?[a-z0-9_]+\.webp)$/)
    if (wimg) {
      const f = new URL(`../assets/wander/${wimg[1]}`, import.meta.url)
      try { const b = readFileSync(f); res.writeHead(200, { 'content-type': 'image/webp', 'cache-control': 'public, max-age=604800' }); return res.end(b) } catch { res.writeHead(404); return res.end() }
    }
    if (p.startsWith('/api/me/') && req.method === 'POST') {
      if (!user) return out(401, { ok: false, error: 'Sign in first.' })
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return out(415, { ok: false })
      if (!allowed('m:' + ip, 300)) return out(429, { ok: false, error: 'Slow down a little.' })
      const b = (await json(req)) || {}
      try {
        if (p === '/api/me/follow') acct.follow(user, b.kind, b.ref, !!b.on)
        else if (p === '/api/me/save') acct.save(user, b.id, !!b.on)
        else if (p === '/api/me/push') acct.linkPush(user, b.sub)
        else if (p === '/api/me/onboarded') acct.onboarded(user)
        else return out(404, { ok: false })
        return out(200, { ok: true })
      } catch (e) { return out(400, { ok: false, error: e.message }) }
    }
    if (p === '/') return html(home(env, eng.homeData()))
    if (p === '/callers') return html(board(env, eng.boardData()))
    if (p === '/how') return html(howPage(env))
    if (p === '/faq') return html(faqPage(env))
    if (p === '/developers') return html(devPage(env))
    if (p === '/terms' || p === '/privacy' || p === '/disclaimer') return html(legalPage(env, p.slice(1)))
    // A pasted call from X. GET works too, so qalibre.app/x?u=<post link> can be shared or bookmarked.
    if (p === '/x') {
      const q = req.method === 'POST' ? await form(req) : url.searchParams
      const link = (q.get('u') || '').trim()
      const token = (q.get('token') || '').match(/0x[a-fA-F0-9]{40}/)?.[0]
      if (!link) { res.writeHead(302, { location: '/#check' }); return res.end() }
      if (!allowed(ip)) return html(pasteError(env, 'That’s 20 checks in an hour from here. Try again a little later.', link), 429)
      const r = await eng.fromX(link, token).catch((e) => { console.log('x check failed', e.message); return { error: 'The chain didn’t answer in time. Try again in a minute.' } })
      if (r.id) { res.writeHead(303, { location: `/r/${r.id}` }); return res.end() }
      if (r.need) return html(needToken(env, r.post, r.why, r.choices))
      return html(pasteError(env, r.error, link), 400)
    }
    if (p === '/roll') {
      const v = url.searchParams.get('v')
      // Promises only: posts that promise nothing keep their own receipt link but never fill the public list.
      const pub = "kind IS NOT NULL AND kind != 'none' AND status != 'failed'"
      const where = v === 'held' || v === 'broke' ? `AND status = 'done' AND verdict = '${v}'` : v === 'watching' ? "AND status = 'watching'" : ''
      return html(roll(env, db.all(`SELECT * FROM watches WHERE ${pub} ${where} ORDER BY id DESC LIMIT 60`), v))
    }
    const png = p.match(/^\/r\/(\d+)\.png$/)
    if (png) {
      const w = db.get('SELECT * FROM watches WHERE id = ?', Number(png[1]))
      if (!w) return html(nf(env), 404)
      const img = await receiptCard(w, w.status === 'done' ? judge(w) : null, cfg.BASE_URL)
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': w.status === 'done' ? 'public, max-age=86400' : 'public, max-age=60' })
      return res.end(img)
    }
    if (p === '/t') {
      const q = (url.searchParams.get('q') || '').trim().match(/0x[a-fA-F0-9]{40}/)
      res.writeHead(302, { location: q ? `/t/${q[0]}` : '/' })
      return res.end()
    }
    const t = p.match(/^\/t\/(0x[a-fA-F0-9]{40})$/)
    if (t) {
      const d = await eng.tokenData(t[1])
      if (d.error) return html(nf(env, d.error), 404)
      return html(tokenPage(env, d.token, d))
    }
    const c = p.match(/^\/c\/(0x[a-fA-F0-9]{40})$/)
    if (c) {
      const d = eng.creatorData(c[1])
      return d ? html(creatorPage(env, d)) : html(nf(env, 'Qalibre has not seen a token from that wallet.'), 404)
    }
    const at = decodeURIComponent(p).match(/^\/@(\w{3,32})$/)
    if (at) {
      const d = eng.callerData(at[1])
      return d ? html(callerPage({ ...env, verified: !!acct.claimedBy('@' + at[1]) }, d)) : html(nf(env, `No calls from @${at[1]} on record yet.`), 404)
    }
    const r = p.match(/^\/r\/(\d+)$/)
    if (r) {
      const w = db.get('SELECT * FROM watches WHERE id = ?', Number(r[1]))
      return w ? html(receiptPage(env, w, w.status === 'done' ? judge(w) : null, db.all('SELECT * FROM events WHERE watch_id = ? ORDER BY id', w.id))) : html(nf(env), 404)
    }
    return html(nf(env), 404)
  } catch (e) {
    console.log('page failed', p, e.stack || e.message)
    if (!res.headersSent) { try { html(errorPage(cfg), 500) } catch { res.writeHead(500); res.end('Something went wrong.') } }
  }
})
const port = Number(process.env.PORT || 8787)
server.listen(port, () => console.log(`qalibre on :${port}`))

// ---- loops ----------------------------------------------------------------------
// Each loop waits for its own previous run, so the public RPC never sees overlapping bursts.
function every(ms, name, fn) {
  const run = async () => {
    const t = Date.now()
    await Promise.resolve().then(fn).catch((e) => console.log(name, 'failed', e.message))
    setTimeout(run, Math.max(1000, ms - (Date.now() - t)))
  }
  run()
}
if (process.env.NO_LOOPS !== '1') {
  every(60_000, 'index', eng.index)
  every(20_000, 'watch', eng.watch)
  if (WANDER) every(60_000, 'scout', () => sc.tick())
  if (WANDER) every(60_000, 'discover', () => dc.index())
  if (WANDER) every(5 * 60_000, 'settle', () => dc.settle((a) => sc.visit(a, 'first')))
  if (WANDER && ex.on) every(5 * 60_000, 'explore', () => ex.tick())
  if (WANDER) every(10 * 60_000, 'returns', () => jr.returns(2))
  if (WANDER && pl.on) every(10 * 60_000, 'claims', () => pl.catchUp())
  if (WANDER) every(10 * 60_000, 'founders', () => fd.check())
  // The X reply bot runs only when X_BOT_ON=1 and all four X keys are set.
  if (bot.on) every(60_000, 'xbot', bot.tick)
}

// Free hosts sleep when idle; a ping every 10 minutes keeps the watcher awake.
if (process.env.PUBLIC_URL) setInterval(() => fetch(`${process.env.PUBLIC_URL}/api/health`).catch(() => {}), 10 * 60_000)

// ---- bot ------------------------------------------------------------------------
const addTo = () => `https://t.me/${cfg.BOT_USERNAME}?startgroup=true`
const welcome = () => [
  '<b>Send Qali first.</b>',
  '',
  'Paste any token, app or collection address on Robinhood Chain. Qali goes there, reads who made it, who holds it and what the code can do, and comes back with a postcard in seconds.',
  '',
  'Add me to a group and anyone can write /qali followed by an address, or reply /qali under a message that has one.',
].join('\n')
const hello = () => [
  'Thanks for adding me. I stay quiet until someone asks.',
  '',
  'Write /qali followed by an address on Robinhood Chain, or reply /qali under a message that has one. Qali goes first and comes back with a postcard.',
].join('\n')
const ADDR = /0x[0-9a-fA-F]{40}/

/** Qali goes to an address and replies in the chat with the postcard: the picture, what it saw, and a link. */
async function sendQali(m, address) {
  if (!WANDER) return
  if (!allowed('tg:' + m.chat.id, 20)) return send(m.chat.id, 'Qali needs a rest. Try again in a little while.', m.message_id)
  if (await isWallet(address)) return send(m.chat.id, WALLET, m.message_id)
  let s
  try { s = await sc.look(address) } catch (e) { if (e.unread) return send(m.chat.id, e.message, m.message_id); console.log('tg look failed', e.message); return send(m.chat.id, 'Qali could not read that place right now. Try again in a minute.', m.message_id) }
  const c = postcardText(s)
  const text = [`<b>${tgEsc(c.title)}</b>${c.symbol ? ` $${tgEsc(c.symbol)}` : ''}`, `${c.go ? 'Every check passed.' : 'Qali turned back.'}`, '', tgEsc(c.note), '', ...c.facts.slice(0, 4).map((f) => '· ' + tgEsc(f))].join('\n')
  const kb = buttons([[{ text: 'Open the postcard', url: `${cfg.BASE_URL}/p/${c.id}` }], [{ text: 'Get your own Qali', url: `${cfg.BASE_URL}/wanderer` }]])
  if (c.image && /^https:/.test(cfg.BASE_URL)) {
    const r = await tg('sendPhoto', { chat_id: m.chat.id, photo: cfg.BASE_URL + c.image, caption: text.slice(0, 1024), parse_mode: 'HTML', reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true }, reply_markup: kb })
    if (r.ok) return r
  }
  return send(m.chat.id, text, m.message_id, kb)
}

export async function onUpdate(u) {
  // Added to a group: one short hello, then silence until someone asks.
  const mc = u.my_chat_member
  if (mc && ['member', 'administrator'].includes(mc.new_chat_member?.status) && ['left', 'kicked'].includes(mc.old_chat_member?.status) && mc.chat.type !== 'private')
    return send(mc.chat.id, hello(), null, buttons([[{ text: 'Send Qali on the web', url: `${cfg.BASE_URL}/go` }]]))
  const m = u.message
  if (!m?.text) return
  const text = m.text.trim()
  if (/^\/(start|help)(@\w+)?\b/i.test(text))
    return send(m.chat.id, m.chat.type === 'private' ? welcome() : hello(), null, buttons([[{ text: 'Add to a group', url: addTo() }], [{ text: 'Get your own Qali', url: `${cfg.BASE_URL}/wanderer` }]]))
  // In a private chat any address is a request. In a group only /qali, or a mention of the bot, is.
  const ask = /^\/qali(@\w+)?\b/i.test(text) || text.toLowerCase().includes('@' + cfg.BOT_USERNAME.toLowerCase())
  const address = (text.match(ADDR) || (ask ? String(m.reply_to_message?.text || m.reply_to_message?.caption || '').match(ADDR) : null))?.[0]
  if ((m.chat.type === 'private' || ask) && address) return sendQali(m, address)
  if (ask) return send(m.chat.id, 'Write /qali followed by an address on Robinhood Chain, or reply /qali under a message that has one.', m.message_id)
  if (m.chat.type === 'private') return send(m.chat.id, welcome())
}

if (process.env.TELEGRAM_BOT_TOKEN) {
  const me = await tg('getMe', {})
  if (me.ok) cfg.BOT_USERNAME = me.result.username
  await tg('setMyShortDescription', { short_description: 'Send Qali first. Paste any address on Robinhood Chain and Qali comes back with a postcard in seconds.' })
  await tg('setMyDescription', { description: 'Send Qali first.\n\nPaste any token, app or collection address on Robinhood Chain. Qali goes there, reads who made it, who holds it and what the code can do, and comes back with a postcard in seconds.\n\nIn groups, write /qali followed by an address. It only sees messages meant for it.' })
  await tg('setMyCommands', { commands: [{ command: 'qali', description: 'Send Qali to an address on Robinhood Chain' }, { command: 'help', description: 'How Qali works' }] })
  poll(onUpdate)
} else console.log('TELEGRAM_BOT_TOKEN not set: bot is off, pages and indexer still run')

export { eng, db, cfg }
