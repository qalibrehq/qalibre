// Reads a call: which token, what kind of promise, and when to come back.
// Plain rules first; the model is asked only when the rules can't tell.

const DAY = 86400, HOUR = 3600
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export function tokenRef(text) {
  const addr = text.match(/0x[a-fA-F0-9]{40}/)
  if (addr) return { address: addr[0] }
  const tick = text.match(/\$([A-Za-z][A-Za-z0-9]{0,15})\b/)
  return tick ? { symbol: tick[1] } : null
}

// A promise points forward, about one token, in one sentence. "It ran 4147x", "3.7M have just been burned",
// "how $X burns", a stats update or a list of six tickers are facts or descriptions, not calls. When unsure,
// nothing is judged: the receipt prints the facts with no verdict, because a wrong "didn't hold" next to a
// real person's name is the worst mistake this product can make.
const DAYNAME = '(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)'
const WHEN = new RegExp(`\\b(will|gonna|going to|about to|next|soon|tonight|tomorrow|today|this (week|weekend|month|${DAYNAME})|on ${DAYNAME}|by ${DAYNAME}|by (the )?(end|eow|eod|eom)|at \\d|in \\d+ ?(m|min|mins|minutes|h|hr|hrs|hours|d|days|w|weeks)\\b|from here|incoming|loading|imminent|easy|minimum|at least)\\b`)
const PAST = /\b(did|ran|was|were|went|made|already|have been|has been|had|confirmed|so far|last (week|night|month|\d+ days)|in the last|yesterday|added to)\b/
const PAST_X = /(did|ran|was|went|made|hit|pumped|up|was a|did a|ran a|is a|is up|already|watched it run)\s+(a\s+)?$/
const LEVERAGE = /\bleverage\b|\blev\b|\b(long|short) setup\b|\bstop ?loss\b|\bperps?\b|\bentry\b/
// Questions promise nothing ("are we going to send it?"), so they are left out.
const sentences = (t) => t.split(/(?<=[.!?\n])\s+|\n+/).map((x) => x.trim()).filter((x) => x && !x.endsWith('?'))

export function kindOf(text) {
  const t = text.toLowerCase()
  const tickers = new Set((text.match(/\$[A-Za-z][A-Za-z0-9]{1,15}\b/g) || []).map((x) => x.toUpperCase()))
  if (tickers.size > 2 && !/0x[a-f0-9]{40}/.test(t)) return { kind: 'none', final: true, why: 'names several tokens' }
  if (LEVERAGE.test(t)) return { kind: 'none', final: true, why: 'a leveraged trade setup' }
  if (/\b(dev|devs|team|creator|founder)s?\b/.test(t) && /(never|won'?t|will not|not)\s+(sell|selling|dump|dumping)|\bnot selling\b|\bdiamond hand/.test(t))
    return { kind: 'dev' }
  for (const s of sentences(t).flatMap((x) => x.split(/[,;]\s+/))) {
    // "burn" next to a time it will happen, within a few words either way; never "burn address", "burn vault"...
    const b = s.replace(/\bburn (address|vault|wallet|rate|rankings?|screenshot|tracker|dashboard|mechanism)\b/g, '')
    const m = b.match(/\bburn(ing|s)?\b/)
    if (!m || /\b(burned|burnt)\b/.test(b.replace(/\bburned by\b/, ''))) continue
    if (WHEN.test(b.slice(Math.max(0, m.index - 40), m.index + 50))) return { kind: 'burn' }
  }
  for (const s of sentences(t)) {
    for (const m of s.matchAll(/(\d+(?:\.\d+)?)\s*x\b/g)) {
      if (Number(m[1]) <= 1 || PAST_X.test(s.slice(Math.max(0, m.index - 16), m.index))) continue
      // Comparisons ("needs to 25x to catch") and maybes ("could 10x") are not promises.
      if (/\b(needs? to|could|might|can|if|would|catch|flip|match)\b/.test(s.slice(0, m.index)) || /^\s*(to )?(catch|flip|match|reach)\b/.test(s.slice(m.index + m[0].length))) continue
      if (WHEN.test(s.slice(Math.max(0, m.index - 40), m.index + 50)) || /\b(will|gonna)\s+(do\s+)?(a\s+)?$/.test(s.slice(Math.max(0, m.index - 16), m.index))) return { kind: 'target', target: Number(m[1]) }
    }
  }
  for (const s of sentences(t)) {
    if (/\b(going up|will pump|will moon|about to (pump|moon|send|rip|fly)|send(ing)? it|up only|going higher|will go higher|mooning soon|ready to (pump|run|send|fly))\b/.test(s) && !PAST.test(s)) return { kind: 'up' }
  }
  return { kind: 'none', final: /\b(\d+x|burn|pump|moon)\b/.test(t), why: 'no promise about the future' }
}

/** Seconds from now until the claim should be checked. Defaults to 24 hours. */
export function horizon(text, now = Math.floor(Date.now() / 1000)) {
  const t = text.toLowerCase()
  const n = t.match(/\b(?:in|within|by|next)\s+(\d+)\s*(min|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|week|weeks)\b/)
  if (n) {
    const u = n[2][0] === 'm' ? 60 : n[2][0] === 'h' ? HOUR : n[2][0] === 'd' ? DAY : 7 * DAY
    return Math.min(Number(n[1]) * u, 30 * DAY)
  }
  if (/\btonight\b/.test(t)) return 12 * HOUR
  if (/\btomorrow\b/.test(t)) return DAY
  if (/\b(next|this) week\b/.test(t)) return 7 * DAY
  if (/\b(next|this) month\b/.test(t)) return 30 * DAY
  const d = DAYS.findIndex((day) => t.includes(day))
  if (d >= 0) {
    // end of that weekday, UTC
    const date = new Date(now * 1000)
    let ahead = (d - date.getUTCDay() + 7) % 7
    if (ahead === 0) ahead = 7
    const end = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + ahead, 23, 59) / 1000
    return end - now
  }
  return DAY
}

/** Ask the model only when plain rules found no checkable promise. Its answer is validated, never trusted.
 *  Uses Cloudflare Workers AI over its REST API when CF_ACCOUNT_ID and CF_AI_TOKEN are set (free tier). */
export async function aiKind(text) {
  const { CF_ACCOUNT_ID: acct, CF_AI_TOKEN: key } = process.env
  if (!acct || !key) return { kind: 'none' }
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acct}/ai/run/@cf/meta/llama-3.1-8b-instruct`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: 'Classify a crypto post. Only a promise about the FUTURE of ONE token counts. Reply with JSON only: {"kind":"dev"|"burn"|"target"|"up"|"none","x":number|null}. dev = says the developer/team will not sell. burn = promises a burn that has not happened yet. target = promises a future price multiple (x). up = says the price will rise. none = anything else, including results that already happened ("it ran 50x", "we burned 1M"), lists of several tokens, trade setups with leverage, news and ads.' },
          { role: 'user', content: text.slice(0, 600) },
        ],
        max_tokens: 40,
      }),
      signal: AbortSignal.timeout(8000),
    }).then((x) => x.json())
    const j = JSON.parse(String(r?.result?.response).match(/\{[^}]*\}/)?.[0] ?? '{}')
    if (j.kind === 'target' && Number(j.x) > 1 && Number(j.x) < 100000) return { kind: 'target', target: Number(j.x) }
    if (['dev', 'burn', 'up'].includes(j.kind)) return { kind: j.kind }
  } catch {}
  return { kind: 'none' }
}
