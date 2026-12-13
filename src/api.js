// The public read API: what the chain has shown about a token, its creator and its callers.
// Read only, no key. Every answer links back to the receipts it was built from.

const addr = /^0x[a-fA-F0-9]{40}$/

const tally = (rows) => {
  const t = { total: 0, held: 0, broke: 0, recorded: 0, watching: 0 }
  for (const r of rows) {
    t.total++
    if (r.status === 'watching') t.watching++
    else if (r.verdict in t) t[r.verdict]++
  }
  return t
}

/** One word an agent or app can act on, from the creator's checked "won't sell" promises and copycat marks.
 *  caution: a promise broke or the token copies an earlier one. clean: promises checked and all held. unknown: nothing to go on. */
export function signal(devPromises, copycat) {
  if (devPromises.broke > 0 || copycat) return 'caution'
  if (devPromises.held > 0) return 'clean'
  return 'unknown'
}

export function api(db, base) {
  const receipt = (w) => ({
    id: w.id,
    url: `${base}/r/${w.id}`,
    image: `${base}/r/${w.id}.png`,
    caller: w.src === 'x' ? w.caller : null,
    token: w.token,
    symbol: w.symbol,
    kind: w.kind,
    claim: w.claim,
    status: w.status,
    verdict: w.status === 'done' ? w.verdict : null,
    called_at: w.lock_time,
    called_block: w.lock_block,
    checked_at: w.check_time || null,
    checked_block: w.check_block || null,
    post: w.x_id ? `https://x.com/i/status/${w.x_id}` : null,
  })
  const live = "status != 'failed'"

  function token(address) {
    if (!addr.test(address)) return { status: 400, body: { error: 'Give a token address: 0x followed by 40 hex characters.' } }
    const t = db.get('SELECT * FROM tokens WHERE address = ? COLLATE NOCASE', address)
    const calls = db.all(`SELECT * FROM watches WHERE token = ? COLLATE NOCASE AND ${live} ORDER BY id DESC LIMIT 200`, address)
    if (!t && !calls.length) return { status: 404, body: { error: 'Qalibre has no record of this token yet.' } }
    const creator = t?.creator || calls[0]?.creator || null
    const dev = creator
      ? tally(db.all(`SELECT status, verdict FROM watches WHERE creator = ? COLLATE NOCASE AND kind = 'dev' AND ${live}`, creator))
      : tally([])
    const copycat = calls.some((w) => w.copy_of)
    return {
      status: 200,
      body: {
        token: address.toLowerCase(),
        symbol: t?.symbol || calls[0]?.symbol || null,
        page: `${base}/t/${address}`,
        signal: signal(dev, copycat),
        creator: creator ? {
          address: creator,
          tokens: db.get('SELECT count(*) n FROM tokens WHERE creator = ? COLLATE NOCASE', creator).n,
          dev_promises: { checked: dev.held + dev.broke, held: dev.held, broke: dev.broke, watching: dev.watching },
          page: `${base}/c/${creator}`,
        } : null,
        copycat,
        calls: tally(calls),
        receipts: calls.slice(0, 20).map(receipt),
      },
    }
  }

  function caller(name) {
    const h = String(name).replace(/^@/, '')
    if (!/^\w{1,32}$/.test(h)) return { status: 400, body: { error: 'Give an X handle, like @name.' } }
    const calls = db.all(`SELECT * FROM watches WHERE caller = ? COLLATE NOCASE AND src = 'x' AND ${live} ORDER BY lock_time DESC LIMIT 200`, '@' + h)
    if (!calls.length) return { status: 404, body: { error: `No calls from @${h} on record yet.` } }
    const c = tally(calls)
    const checked = c.held + c.broke
    return {
      status: 200,
      body: {
        caller: calls[0].caller,
        page: `${base}/${calls[0].caller}`,
        calls: c,
        held_rate: checked ? Math.round((c.held / checked) * 1000) / 1000 : null,
        receipts: calls.slice(0, 20).map(receipt),
      },
    }
  }

  function one(id) {
    const w = db.get(`SELECT * FROM watches WHERE id = ? AND ${live}`, Number(id))
    return w ? { status: 200, body: receipt(w) } : { status: 404, body: { error: 'No receipt with that number.' } }
  }

  return { token, caller, receipt: one }
}
