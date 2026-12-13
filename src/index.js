// Qalibre server: the site where calls from X are pasted and checked, the indexer, the live watcher,
// and the optional Telegram bot, in one process.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { open } from './db.js'
import { engine } from './engine.js'
import { pusher } from './push.js'
import { poll, send, tg, buttons } from './telegram.js'
import { head } from './chain.js'
import { judge } from './verdict.js'
import { home, receiptPage, roll, notFound, tokenPage, callerPage, creatorPage, needToken, pasteError, board, howPage, faqPage } from './pages.js'
import { receiptCard } from './card.js'

const cfg = {
  BASE_URL: process.env.BASE_URL || 'http://127.0.0.1:8787',
  BOT_USERNAME: process.env.BOT_USERNAME || 'QalibreBot',
}
const db = open()
const push = pusher(db, cfg.BASE_URL)
const eng = engine(db, cfg, push)

// ---- web ----------------------------------------------------------------------
let cachedHead = { at: 0, block: 0 }

// Each check reads the chain for a few seconds, so one visitor gets 20 new checks an hour.
const quota = new Map()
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
  name: 'Qalibre', short_name: 'Qalibre', description: 'Every call gets a receipt.', start_url: '/', display: 'standalone',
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
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const p = url.pathname
  const html = (body, status = 200) => { res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' }); res.end(body) }
  try {
    if (p === '/api/health') return res.end('ok')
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
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
      const b = await json(req)
      try {
        if (!allowed('f:' + ip, 120)) throw new Error('slow down')
        push.follow(b?.sub, b?.kind, b?.ref, !!b?.on)
        res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":true}')
      } catch (e) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: false, error: e.message })) }
    }
    if (p === '/') return html(home(cfg, eng.homeData()))
    if (p === '/callers') return html(board(cfg, eng.boardData()))
    if (p === '/how') return html(howPage(cfg))
    if (p === '/faq') return html(faqPage(cfg))
    // A pasted call from X. GET works too, so qalibre.app/x?u=<post link> can be shared or bookmarked.
    if (p === '/x') {
      const q = req.method === 'POST' ? await form(req) : url.searchParams
      const link = (q.get('u') || '').trim()
      const token = (q.get('token') || '').match(/0x[a-fA-F0-9]{40}/)?.[0]
      if (!link) { res.writeHead(302, { location: '/#check' }); return res.end() }
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
      if (!allowed(ip)) return html(pasteError(cfg, 'That’s 20 checks in an hour from here. Try again a little later.', link), 429)
      const r = await eng.fromX(link, token).catch((e) => { console.log('x check failed', e.message); return { error: 'The chain didn’t answer in time. Try again in a minute.' } })
      if (r.id) { res.writeHead(303, { location: `/r/${r.id}` }); return res.end() }
      if (r.need) return html(needToken(cfg, r.post, r.why, r.choices))
      return html(pasteError(cfg, r.error, link), 400)
    }
    if (p === '/roll') {
      const v = url.searchParams.get('v')
      const where = v === 'held' || v === 'broke' ? `WHERE status = 'done' AND verdict = '${v}'` : v === 'watching' ? "WHERE status = 'watching'" : ''
      return html(roll(cfg, db.all(`SELECT * FROM watches ${where} ORDER BY id DESC LIMIT 60`), v))
    }
    const png = p.match(/^\/r\/(\d+)\.png$/)
    if (png) {
      const w = db.get('SELECT * FROM watches WHERE id = ?', Number(png[1]))
      if (!w) return html(notFound(cfg), 404)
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
      if (d.error) return html(notFound(cfg, d.error), 404)
      return html(tokenPage(cfg, d.token, d))
    }
    const c = p.match(/^\/c\/(0x[a-fA-F0-9]{40})$/)
    if (c) {
      const d = eng.creatorData(c[1])
      return d ? html(creatorPage(cfg, d)) : html(notFound(cfg, 'Qalibre has not seen a token from that wallet.'), 404)
    }
    const at = decodeURIComponent(p).match(/^\/@(\w{3,32})$/)
    if (at) {
      const d = eng.callerData(at[1])
      return d ? html(callerPage(cfg, d)) : html(notFound(cfg, `No calls from @${at[1]} on record yet.`), 404)
    }
    const r = p.match(/^\/r\/(\d+)$/)
    if (r) {
      const w = db.get('SELECT * FROM watches WHERE id = ?', Number(r[1]))
      return w ? html(receiptPage(cfg, w, w.status === 'done' ? judge(w) : null, db.all('SELECT * FROM events WHERE watch_id = ? ORDER BY id', w.id))) : html(notFound(cfg), 404)
    }
    return html(notFound(cfg), 404)
  } catch (e) {
    console.log('page failed', p, e.message)
    res.writeHead(500); res.end('error')
  }
})
const port = Number(process.env.PORT || 8787)
server.listen(port, () => console.log(`qalibre on :${port}`))

// ---- loops ----------------------------------------------------------------------
// Each loop waits for its own previous run, so the public RPC never sees overlapping bursts.
function every(ms, name, fn) {
  const run = async () => {
    const t = Date.now()
    await fn().catch((e) => console.log(name, 'failed', e.message))
    setTimeout(run, Math.max(1000, ms - (Date.now() - t)))
  }
  run()
}
if (process.env.NO_LOOPS !== '1') {
  every(60_000, 'index', eng.index)
  every(20_000, 'watch', eng.watch)
}

// Free hosts sleep when idle; a ping every 10 minutes keeps the watcher awake.
if (process.env.PUBLIC_URL) setInterval(() => fetch(`${process.env.PUBLIC_URL}/api/health`).catch(() => {}), 10 * 60_000)

// ---- bot ------------------------------------------------------------------------
const addTo = () => `https://t.me/${cfg.BOT_USERNAME}?startgroup=true`
const welcome = () => [
  '<b>Qalibre</b> remembers calls on Robinhood Chain and comes back with the receipt.',
  '',
  'Add me to a group, then reply /remember under any call. I note the block, watch the chain, and come back to that message with what actually happened. If the dev dumps or the pool is pulled first, I say so right away.',
  '',
  'To try it here, forward me a call and reply /remember to it.',
].join('\n')
const hello = () => [
  'Thanks for adding me. I stay quiet until someone asks.',
  '',
  'Reply /remember under any call about a Robinhood Chain token, by $TICKER or contract address. I watch it live and come back to that message with the receipt.',
].join('\n')

export async function onUpdate(u) {
  // Added to a group: one short hello, then silence until someone asks.
  const mc = u.my_chat_member
  if (mc && ['member', 'administrator'].includes(mc.new_chat_member?.status) && ['left', 'kicked'].includes(mc.old_chat_member?.status) && mc.chat.type !== 'private')
    return send(mc.chat.id, hello(), null, buttons([[{ text: 'How receipts look', url: `${cfg.BASE_URL}/roll` }]]))
  const m = u.message
  if (!m?.text) return
  const text = m.text.trim()
  if (/^\/(start|help)(@\w+)?\b/i.test(text))
    return send(m.chat.id, m.chat.type === 'private' ? welcome() : hello(), null, buttons([[{ text: 'Add to a group', url: addTo() }], [{ text: 'See every receipt', url: `${cfg.BASE_URL}/roll` }]]))
  const mention = text.toLowerCase().includes('@' + cfg.BOT_USERNAME.toLowerCase()) && /remember/i.test(text)
  if (/^\/remember(@\w+)?\b/i.test(text) || mention) return eng.remember(m)
}

if (process.env.TELEGRAM_BOT_TOKEN) {
  const me = await tg('getMe', {})
  if (me.ok) cfg.BOT_USERNAME = me.result.username
  await tg('setMyShortDescription', { short_description: 'Every call gets a receipt. Remembers calls on Robinhood Chain and comes back with what the chain recorded.' })
  await tg('setMyDescription', { description: 'Qalibre remembers calls on Robinhood Chain and comes back with the receipt.\n\nReply /remember under any call about a token. Qalibre notes the block, watches the chain live, and comes back to that message with what actually happened, block numbers included.\n\nIn groups it only sees messages meant for it.' })
  await tg('setMyCommands', { commands: [{ command: 'remember', description: 'Reply to a call: Qalibre watches it and comes back with the receipt' }, { command: 'help', description: 'How Qalibre works' }] })
  poll(onUpdate)
} else console.log('TELEGRAM_BOT_TOKEN not set: bot is off, pages and indexer still run')

export { eng, db, cfg }
