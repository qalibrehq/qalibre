// The engine: indexes every pool and token, locks claims, fires live alarms, and comes back with receipts.
import { pools, poolsOf, launches, moonaLaunches, MOONA_START, labels, poolStates, snapshot, stateAt, blockAt, head, ETH, USDG } from './chain.js'
import { readPost } from './x.js'
import { tokenRef, horizon, readCall } from './claims.js'
import { judge, VERDICT } from './verdict.js'
import { check } from './alarms.js'
import { send, sendPhoto, buttons, esc } from './telegram.js'
import { receiptCard } from './card.js'
import { pretty, span } from './pages.js'

const now = () => Math.floor(Date.now() / 1000)
const fmt = (n) => Number(n).toLocaleString('en-US')
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`
const PONS_START = 123312300
// The rolling index starts a week back: about 750,000 blocks a day.
const WINDOW = 5_250_000

export function engine(db, cfg, push = null) {
  // Everyone following the receipt, its caller (X calls only: Telegram names are another namespace) or its token.
  const targets = (w) => [['r', w.id], ['token', w.token], ...(w.src === 'x' ? [['caller', w.caller]] : [])]
  const tell = (w, msg) => push?.notify(targets(w), { url: `${cfg.BASE_URL}/r/${w.id}`, tag: `r${w.id}`, ...msg }).catch((e) => console.log('notify failed', e.message))

  // ---- index --------------------------------------------------------------
  function savePool(p) {
    db.run('INSERT OR IGNORE INTO pools (id, c0, c1, fee, spacing, hooks, block) VALUES (?,?,?,?,?,?,?)', p.id, p.c0, p.c1, p.fee, p.spacing, p.hooks, p.block)
    for (const t of [p.c0, p.c1]) if (t !== ETH) db.run('INSERT INTO tokens (address, first_block) VALUES (?, ?) ON CONFLICT(address) DO UPDATE SET first_block = MIN(first_block, excluded.first_block)', t, p.block)
  }

  async function index() {
    const top = await head()
    // Every Uniswap v4 pool, which covers Pons launches and every other token that trades on v4.
    let from = Number(db.meta('pools_idx') ?? top - WINDOW - 1) + 1
    for (let i = 0; i < 4 && from <= top; i++) {
      const to = Math.min(from + 5_000_000, top)
      const found = await pools(from, to)
      db.tx(() => {
        for (const p of found) savePool(p)
        db.meta('pools_idx', to)
      })
      from = to + 1
    }
    // Pons launches name the creator directly.
    let pf = Number(db.meta('pons_idx') ?? PONS_START - 1) + 1
    for (let i = 0; i < 4 && pf <= top; i++) {
      const to = Math.min(pf + 5_000_000, top)
      const found = await launches(pf, to)
      db.tx(() => {
        for (const l of found) {
          db.run('INSERT INTO tokens (address, first_block) VALUES (?, ?) ON CONFLICT(address) DO UPDATE SET first_block = MIN(first_block, excluded.first_block)', l.token, l.block)
          db.run("UPDATE tokens SET creator = ?, creator_src = 'pons' WHERE address = ?", l.creator, l.token)
        }
        db.meta('pons_idx', to)
      })
      pf = to + 1
    }
    // Moona launches name the creator and the curve that holds the unsold supply.
    let mf = Number(db.meta('moona_idx') ?? MOONA_START - 1) + 1
    for (let i = 0; i < 4 && mf <= top; i++) {
      const to = Math.min(mf + 5_000_000, top)
      const found = await moonaLaunches(mf, to)
      db.tx(() => {
        for (const l of found) {
          db.run('INSERT INTO tokens (address, first_block) VALUES (?, ?) ON CONFLICT(address) DO UPDATE SET first_block = MIN(first_block, excluded.first_block)', l.token, l.block)
          db.run("UPDATE tokens SET creator = ?, creator_src = 'moona', curve = ? WHERE address = ?", l.creator, l.curve, l.token)
        }
        db.meta('moona_idx', to)
      })
      mf = to + 1
    }
    // Names for tokens that have none yet, newest first; the owner stands in as creator when nothing better is known.
    // Up to 40 seconds of naming per run: Pons first (it is small and fully indexed), then newest first.
    for (const t0 = Date.now(); Date.now() - t0 < 40_000; ) {
      const todo = db.all("SELECT address FROM tokens WHERE symbol IS NULL ORDER BY creator_src IN ('pons', 'moona') DESC, first_block DESC LIMIT 120").map((r) => r.address)
      if (!todo.length) break
      const got = await labels(todo)
      db.tx(() => {
        for (const g of got) {
          db.run('UPDATE tokens SET symbol = ?, name = ? WHERE address = ?', g.symbol || '?', g.name, g.token)
          if (g.owner) db.run("UPDATE tokens SET creator = ?, creator_src = 'owner' WHERE address = ? AND creator IS NULL", g.owner, g.token)
        }
      })
    }
  }

  // ---- lock -----------------------------------------------------------------
  async function resolveToken(ref) {
    if (ref.address) {
      return complete(db.get('SELECT * FROM tokens WHERE address = ? COLLATE NOCASE', ref.address), ref.address)
    }
    const rows = db.all('SELECT * FROM tokens WHERE symbol = ? COLLATE NOCASE ORDER BY first_block ASC LIMIT 6', ref.symbol)
    if (!rows.length) return { error: `No $${esc(ref.symbol)} launched this week or on Pons. Put its contract address in the call and I'll find it anywhere on Robinhood Chain.` }
    if (rows.length > 1)
      return { error: `${rows.length === 6 ? 'Six or more' : rows.length} tokens use $${esc(ref.symbol)}. The first one is <code>${rows[0].address}</code>.\nPut the contract address in the call so I check the right one.`, candidates: rows, symbol: ref.symbol }
    return complete(rows[0], rows[0].address)
  }

  /** Makes sure a token has its pools and its name, looking them up on chain when the rolling index doesn't have them. */
  async function complete(row, address) {
    // Older than the rolling window: search the whole chain for this one token.
    if (!row || !db.get('SELECT 1 FROM pools WHERE c0 = ? OR c1 = ? LIMIT 1', row.address, row.address)) {
      const found = await poolsOf(address, await head())
      if (!found.length) return { error: 'That contract has no Uniswap v4 pool on Robinhood Chain, so there is no price to watch yet.' }
      db.tx(() => found.forEach(savePool))
      row = db.get('SELECT * FROM tokens WHERE address = ? COLLATE NOCASE', address)
    }
    if (!row.symbol) {
      const [g] = await labels([row.address])
      db.run('UPDATE tokens SET symbol = ?, name = ? WHERE address = ?', g.symbol || '?', g.name, row.address)
      if (g.owner && !row.creator) db.run("UPDATE tokens SET creator = ?, creator_src = 'owner' WHERE address = ?", g.owner, row.address)
      row = db.get('SELECT * FROM tokens WHERE address = ?', row.address)
    }
    return row
  }

  /** The pool to price a token from: paired with ETH if possible, then USDG, then anything; the deepest one. */
  async function bestPool(token) {
    const list = db.all('SELECT * FROM pools WHERE c0 = ? OR c1 = ? ORDER BY block DESC LIMIT 24', token, token)
    if (!list.length) return null
    const rank = (p) => { const other = p.c0 === token ? p.c1 : p.c0; return other === ETH ? 2 : other === USDG ? 1 : 0 }
    const best = Math.max(...list.map(rank))
    const candidates = list.filter((p) => rank(p) === best).slice(0, 12)
    const states = await poolStates(candidates.map((p) => p.id))
    let pick = null
    states.forEach((s, i) => { if (!pick || BigInt(s.liq) > BigInt(pick.s.liq)) pick = { p: candidates[i], s } })
    return { id: pick.p.id, block: pick.p.block, tokenIs0: pick.p.c0 === token ? 1 : 0, quote: pick.p.c0 === token ? pick.p.c1 : pick.p.c0 }
  }

  async function remember(m) {
    const text = m.text.trim()
    const target = m.reply_to_message
    const claim = (target?.text || target?.caption || text.replace(/^\/remember(@\w+)?/i, '').replace(new RegExp('@' + cfg.BOT_USERNAME, 'ig'), '').replace(/remember( this)?:?/i, '')).trim()
    if (!claim) return send(m.chat.id, 'Reply to a call with /remember and I will come back with the receipt.', m.message_id)
    const ref = tokenRef(claim)
    if (!ref) return send(m.chat.id, 'I could not find a token in that call. It needs a $TICKER or a contract address.', m.message_id)
    const tok = await resolveToken(ref)
    if (tok.error) return send(m.chat.id, tok.error, m.message_id)

    const k = await readCall(claim)
    const pool = await bestPool(tok.address)
    const snap = await snapshot(tok.address, tok.creator, pool?.id)
    const t = now()
    const due = t + horizon(claim, t)
    // Copies are checked against everything indexed: all of Pons, plus every token launched in the rolling week.
    const copy = db.get('SELECT address, first_block FROM tokens WHERE symbol = ? COLLATE NOCASE AND first_block < ? ORDER BY first_block ASC LIMIT 1', tok.symbol, tok.first_block)
    // A forwarded call belongs to whoever first said it, not to whoever forwarded it.
    const origin = target?.forward_origin
    const from = origin?.sender_user || (origin ? null : target?.from)
    const caller = from?.username ? '@' + from.username
      : from?.first_name || origin?.sender_user_name || (origin?.chat?.username ? '@' + origin.chat.username : origin?.chat?.title) || 'someone'
    const callerId = from?.id ? String(from.id) : origin?.chat?.id ? String(origin.chat.id) : null
    const msg = target?.message_id ?? m.message_id

    const r = db.run(
      `INSERT INTO watches (read_by, promise, chat_id, claim_msg, caller, caller_id, claim, kind, target, token, symbol, creator, pool, token_is0, quote, copy_of, copy_block, lock_block, lock_time, due, supply, dev0, dead0, sqrt0, liq0)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      k.by, k.quote ?? null, String(m.chat.id), msg, caller, callerId, claim.slice(0, 500), k.kind, k.target ?? null, tok.address, tok.symbol, tok.creator, pool?.id ?? null, pool?.tokenIs0 ?? null, pool?.quote ?? null,
      copy?.address ?? null, copy?.first_block ?? null, snap.block, t, due, snap.supply, snap.dev, snap.dead, snap.sqrt, snap.liq,
    )
    const id = Number(r.lastInsertRowid)
    const at = new Date(due * 1000)
    const hm = at.toISOString().slice(11, 16) + ' UTC'
    const when = due - t < 20 * 3600 ? `at ${hm}` : `on ${at.toUTCString().slice(0, 11)}, ${hm}`
    const lines = [
      `<b>Noted.</b> Receipt No. ${id} is open.`,
      `I'm watching $${esc(tok.symbol)} live from block ${fmt(snap.block)}. If the chain answers early, I'll say so here right away; otherwise I come back ${when}.`,
    ]
    if (!tok.creator) lines.push('', 'I can\'t tell who created this token, so the receipt covers price, liquidity and burns, not the dev wallet.')
    if (copy) lines.push('', `<b>Heads up:</b> this is not the first $${esc(tok.symbol)}. An earlier one, <code>${short(copy.address)}</code>, started trading ${fmt(tok.first_block - copy.first_block)} blocks before it.`)
    if (origin) lines.push('', 'Forwarded call: the receipt counts from now, not from when it was first posted.')
    return send(m.chat.id, lines.join('\n'), msg, links(id, tok.address, tok.symbol))
  }

  // ---- calls from X -----------------------------------------------------------
  const MAX_AGE = 30 * 86400
  const plain = (s) => s.replace(/<[^>]+>/g, '')

  /** Reads an X post, locks the call at the block the post went out, and settles it at once if its time
   *  has already passed. Returns { id } for the receipt, or { need: 'token', post, why } / { error }. */
  async function fromX(link, tokenAddress) {
    const post = await readPost(link)
    if (post.error) return post
    const existing = db.get('SELECT id FROM watches WHERE x_id = ?', post.id)
    if (existing) return { id: existing.id }
    const t = now()
    if (post.time > t + 60) return { error: 'That post’s time is in the future, which X IDs don’t allow. Check the link.' }
    if (t - post.time > MAX_AGE) return { error: 'Qalibre checks calls from the last 30 days. That post is older.' }
    const ref = tokenAddress ? { address: tokenAddress } : tokenRef(post.text)
    if (!ref) return { need: 'token', post, why: 'The post doesn’t name a token by $TICKER or contract address.' }
    const tok = await resolveToken(ref)
    if (tok.candidates) return { need: 'token', post, why: `More than one token is called $${tok.symbol}. Pick the one this call is about, or paste its contract address.`, choices: await byDepth(tok.candidates) }
    if (tok.error) return { need: 'token', post, why: ref.symbol ? `Qalibre hasn’t indexed a $${ref.symbol}. It knows every Pons launch and every token from the last week.` : plain(tok.error) }

    const k = await readCall(post.text)
    const pool = await bestPool(tok.address)
    const cur = await snapshot(tok.address, tok.creator, pool?.id)
    const lockBlock = await blockAt(post.time)
    const s0 = await stateAt(tok.address, tok.creator, pool?.id, pool?.block ?? 0, lockBlock, cur)
    const due = post.time + horizon(post.text, post.time)
    const copy = db.get('SELECT address, first_block FROM tokens WHERE symbol = ? COLLATE NOCASE AND first_block < ? ORDER BY first_block ASC LIMIT 1', tok.symbol, tok.first_block)
    let r
    try {
      r = db.run(
        `INSERT INTO watches (read_by, promise, src, chat_id, x_id, x_name, caller, claim, kind, target, token, symbol, creator, pool, token_is0, quote, copy_of, copy_block, lock_block, lock_time, due, supply, dev0, dead0, sqrt0, liq0)
         VALUES (?,?,'x','',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        k.by, k.quote ?? null, post.id, post.name.slice(0, 60), '@' + post.handle, post.text.slice(0, 500), k.kind, k.target ?? null, tok.address, tok.symbol, tok.creator, pool?.id ?? null, pool?.tokenIs0 ?? null, pool?.quote ?? null,
        copy?.address ?? null, copy?.first_block ?? null, lockBlock, post.time, due, s0.supply, s0.dev, s0.dead, s0.sqrt, s0.liq,
      )
    } catch {
      // Two people pasted the same post at once: the first one wins.
      const again = db.get('SELECT id FROM watches WHERE x_id = ?', post.id)
      if (again) return { id: again.id }
      throw new Error('could not save the call')
    }
    const id = Number(r.lastInsertRowid)
    if (due > t) push?.notify([['caller', '@' + post.handle], ['token', tok.address]], { title: `New call from @${post.handle}`, body: `"${post.text.slice(0, 110)}" Qalibre is watching $${tok.symbol}.`, url: `${cfg.BASE_URL}/r/${id}`, tag: `r${id}` }).catch(() => {})
    // The call's time is already up: settle it now, at the block its window closed.
    if (due <= t) {
      const w = db.get('SELECT * FROM watches WHERE id = ?', id)
      const dueBlock = await blockAt(due)
      await close(w, await stateAt(tok.address, tok.creator, pool?.id, pool?.block ?? 0, dueBlock, cur), null, due)
    }
    return { id }
  }

  /** Tokens sharing a ticker, deepest pool first, so the one people actually trade is usually on top. */
  async function byDepth(rows) {
    const pools = rows.flatMap((r) => db.all('SELECT id, c0, c1 FROM pools WHERE c0 = ? OR c1 = ? ORDER BY block DESC LIMIT 4', r.address, r.address).map((p) => ({ ...p, token: r.address })))
    const states = await poolStates(pools.map((p) => p.id)).catch(() => [])
    const depth = {}
    states.forEach((st, i) => { const t = pools[i].token; if (BigInt(st.liq) > BigInt(depth[t] ?? 0)) depth[t] = st.liq })
    return rows.map((r) => ({ address: r.address, symbol: r.symbol, name: r.name, first_block: r.first_block, liq: depth[r.address] ?? '0' }))
      .sort((a, b) => (BigInt(b.liq) > BigInt(a.liq) ? 1 : BigInt(b.liq) < BigInt(a.liq) ? -1 : a.first_block - b.first_block))
  }

  const links = (id, token, symbol) => buttons([[{ text: 'Open receipt', url: `${cfg.BASE_URL}/r/${id}` }, { text: `Every call on $${symbol}`, url: `${cfg.BASE_URL}/t/${token}` }]])

  // ---- alarms and comebacks ---------------------------------------------------
  async function close(w, s, verdict, at = now()) {
    Object.assign(w, { dev1: s.dev, dead1: s.dead, sqrt1: s.sqrt, check_block: s.block, check_time: at })
    const j = judge(w)
    if (verdict) j.verdict = verdict
    db.run("UPDATE watches SET status = 'done', verdict = ?, check_block = ?, check_time = ?, dev1 = ?, dead1 = ?, sqrt1 = ? WHERE id = ?", j.verdict, w.check_block, w.check_time, w.dev1, w.dead1, w.sqrt1, w.id)
    db.run('INSERT INTO events (watch_id, block, time, kind, text) VALUES (?,?,?,?,?)', w.id, w.check_block, w.check_time, 'checked', verdict ? 'The chain answered early.' : 'Checked at the deadline.')
    tell(w, { title: `${VERDICT[j.verdict]}: Receipt No. ${w.id}`, body: `${w.caller} on $${w.symbol}: "${pretty(w).slice(0, 100)}"` })
    if (!w.chat_id) return
    const text = receiptText(w, j, !!verdict)
    const png = await receiptCard(w, j, cfg.BASE_URL).catch((e) => console.log('card failed', e.message))
    const r = png && text.length <= 1024 ? await sendPhoto(w.chat_id, png, text, w.claim_msg, links(w.id, w.token, w.symbol)) : null
    if (!r?.ok) await send(w.chat_id, text, w.claim_msg, links(w.id, w.token, w.symbol))
  }

  async function watch() {
    const rows = db.all("SELECT * FROM watches WHERE status = 'watching' ORDER BY id LIMIT 40")
    for (const w of rows) {
      try {
        const s = await snapshot(w.token, w.creator, w.pool)
        if (w.due <= now()) {
          // Checked late (a restart, a slow RPC): judge the state at the deadline, not now.
          const late = now() - w.due > 120
          const pb = late && w.pool ? db.get('SELECT block FROM pools WHERE id = ?', w.pool)?.block ?? 0 : 0
          await close(w, late ? await stateAt(w.token, w.creator, w.pool, pb, await blockAt(w.due), s) : s, null, late ? w.due : now())
          continue
        }
        const r = check(w, s, JSON.parse(w.alarms || '{}'))
        // Written only when the alarm state actually moved: an unchanged watch costs no database write.
        const next = JSON.stringify(r.state)
        if (next !== (w.alarms || '{}')) db.run('UPDATE watches SET alarms = ? WHERE id = ?', next, w.id)
        if (r.resolve) { await close(w, s, r.resolve); continue }
        for (const a of r.alarms) {
          db.run('INSERT INTO events (watch_id, block, time, kind, text) VALUES (?,?,?,?,?)', w.id, s.block, now(), a.key, a.text.charAt(0).toUpperCase() + a.text.slice(1) + '.')
          tell(w, { title: `Live alarm on $${w.symbol}`, body: `${a.text.charAt(0).toUpperCase() + a.text.slice(1)}. Receipt No. ${w.id}, ${w.caller}.` })
        }
        if (w.chat_id) for (const a of r.alarms)
          await send(w.chat_id, `<b>Live alarm</b> on Receipt No. ${w.id}: ${esc(a.text)}.\nBlock ${fmt(s.block)} · ${cfg.BASE_URL}/r/${w.id}`, w.claim_msg)
      } catch (e) {
        console.log('watch failed', w.id, e.message)
        if (now() - w.due > 86400) db.run("UPDATE watches SET status = 'failed' WHERE id = ?", w.id)
      }
    }
  }

  function receiptText(w, j, early) {
    const p = pretty(w)
    const claim = p.length > 160 ? p.slice(0, 157) + '…' : p
    const lines = [
      `<b>${early ? 'The chain answered early.' : 'Came back.'}</b> Receipt No. ${w.id}, ${span(w.check_time - w.lock_time).toLowerCase()} later.`,
      '',
      `"${esc(claim)}"`,
      `${esc(w.caller)} on $${esc(w.symbol)}`,
      '',
      `<b>${VERDICT[j.verdict]}</b>`,
      ...j.facts.map(([k, v]) => `${k}: ${v}`),
    ]
    if (w.copy_of) lines.push(`copy: an earlier $${esc(w.symbol)} is <code>${short(w.copy_of)}</code>`)
    lines.push('', `Locked at block ${fmt(w.lock_block)}, checked at block ${fmt(w.check_block)}.`)
    // Live, the receipt and token pages are buttons under the message; only local runs spell the links out.
    if (!/^https:/.test(cfg.BASE_URL)) lines.push(`${cfg.BASE_URL}/r/${w.id}`)
    return lines.join('\n')
  }

  /** Everything the token page shows. Looks the token up on chain if the index doesn't have it yet. */
  async function tokenData(address) {
    const t = await complete(db.get('SELECT * FROM tokens WHERE address = ? COLLATE NOCASE', address), address)
    if (t.error) return t
    const sym = t.symbol
    return {
      token: t,
      calls: db.all('SELECT * FROM watches WHERE token = ? COLLATE NOCASE ORDER BY id DESC LIMIT 100', t.address),
      copies: db.all('SELECT address, first_block FROM tokens WHERE symbol = ? COLLATE NOCASE ORDER BY first_block ASC LIMIT 12', sym),
      copyCount: db.get('SELECT count(*) n FROM tokens WHERE symbol = ? COLLATE NOCASE', sym).n,
      siblings: t.creator && t.creator_src === 'pons' ? db.all("SELECT address, symbol, first_block FROM tokens WHERE creator = ? AND creator_src = 'pons' AND address != ? ORDER BY first_block DESC LIMIT 20", t.creator, t.address) : [],
    }
  }

  // Public lists show promises only. A post that promises nothing still gets its facts receipt at its own
  // link, for whoever pasted it, but it never fills a feed or a caller's record.
  const PROMISE = "kind IS NOT NULL AND kind != 'none' AND status != 'failed'"

  /** A caller's page: every call they made, newest first. Callers are known by their public @username. */
  function callerData(name) {
    const handle = '@' + name.replace(/^@/, '')
    // Pages belong to X handles: a Telegram username is a different person's namespace.
    const any = db.get("SELECT caller FROM watches WHERE caller = ? COLLATE NOCASE AND src = 'x' LIMIT 1", handle)
    if (!any) return null
    const calls = db.all(`SELECT * FROM watches WHERE caller = ? COLLATE NOCASE AND src = 'x' AND ${PROMISE} ORDER BY lock_time DESC LIMIT 200`, handle)
    return { handle: any.caller, calls }
  }

  /** A creator's page: every token tied to the wallet and every call made about them. */
  function creatorData(address) {
    const tokens = db.all('SELECT * FROM tokens WHERE creator = ? COLLATE NOCASE ORDER BY first_block DESC LIMIT 60', address)
    if (!tokens.length) return null
    const count = db.get('SELECT count(*) n FROM tokens WHERE creator = ? COLLATE NOCASE', address).n
    const calls = db.all('SELECT * FROM watches WHERE creator = ? COLLATE NOCASE ORDER BY id DESC LIMIT 100', address)
    const per = Object.fromEntries(db.all('SELECT token, count(*) n FROM watches WHERE creator = ? COLLATE NOCASE GROUP BY token', address).map((r) => [r.token, r.n]))
    const reused = db.get("SELECT symbol, count(*) n FROM tokens WHERE creator = ? COLLATE NOCASE AND symbol IS NOT NULL AND symbol != '?' GROUP BY symbol COLLATE NOCASE ORDER BY n DESC LIMIT 1", address)
    return { address: tokens[0].creator, tokens, count, calls, per, reused, source: tokens[0].creator_src }
  }

  /** The home page's live numbers and its latest receipts. */
  function homeData() {
    const n = db.get(`SELECT count(*) total, sum(status = 'done' AND verdict = 'held') held, sum(status = 'done' AND verdict = 'broke') broke,
      sum(status = 'watching') watching, count(DISTINCT CASE WHEN src = 'x' THEN lower(caller) END) callers FROM watches WHERE ${PROMISE}`)
    return { stats: n, latest: db.all(`SELECT * FROM watches WHERE ${PROMISE} ORDER BY id DESC LIMIT 6`) }
  }

  /** Callers on X with at least three checkable calls, by the share that held up. */
  const BOARD_MIN = 3
  function boardData() {
    const ranked = db.all(`SELECT caller, count(*) calls, sum(verdict = 'held') held, sum(verdict = 'broke') broke, sum(status = 'watching') open
      FROM watches WHERE src = 'x' AND ${PROMISE} GROUP BY lower(caller)
      HAVING sum(verdict = 'held') + sum(verdict = 'broke') >= ${BOARD_MIN}
      ORDER BY (sum(verdict = 'held') * 1.0 / (sum(verdict = 'held') + sum(verdict = 'broke'))) DESC, sum(verdict = 'held') + sum(verdict = 'broke') DESC LIMIT 100`)
    const recent = db.all(`SELECT caller, count(*) calls, sum(verdict = 'held') held, sum(verdict = 'broke') broke, sum(status = 'watching') open, max(lock_time) last
      FROM watches WHERE src = 'x' AND ${PROMISE} GROUP BY lower(caller) ORDER BY last DESC LIMIT 30`)
    return { ranked, recent, min: BOARD_MIN }
  }

  return { index, remember, fromX, watch, tokenData, callerData, creatorData, homeData, boardData }
}
