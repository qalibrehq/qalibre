// Reads a call: which token, what kind of promise, and when to come back.
// AI reads the post; plain rules check its reading; the chain settles the verdict.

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
const WHEN = new RegExp(`\\b(will|gonna|going to|about to|next|soon|tonight|tomorrow|today|this (week|weekend|month|${DAYNAME})|on ${DAYNAME}|by ${DAYNAME}|by (the )?(end|eow|eod|eom|weekend)|at \\d|in \\d+ ?(m|min|mins|minutes|h|hr|hrs|hours|d|days|w|weeks)\\b|from here|incoming|loading|imminent|easy|minimum|at least)\\b`)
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
  if (/\b(the|this) weekend\b/.test(t)) {
    const d = new Date(now * 1000), ahead = (7 - d.getUTCDay()) % 7 || 7
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + ahead, 23, 59) / 1000 - now
  }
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

// ---- AI reads, the chain judges ---------------------------------------------------------------------
// A model reads the post the way a person would: slang, typos, promises buried mid-thread. It never
// decides a verdict. It must quote the exact words of the promise, and that quote is checked against
// the post and against the same hard rules above. When the model and the rules disagree, nothing is
// judged: the receipt prints the facts with no verdict.

const MODEL = () => process.env.CF_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
export const aiOn = () => !!(process.env.CF_ACCOUNT_ID && process.env.CF_AI_TOKEN)
const norm = (x) => String(x).toLowerCase().replace(/[“”"‘’']/g, "'").replace(/\s+/g, ' ').trim()

const PROMPT = `You read crypto posts on X and find a promise the blockchain can later check.
Only a promise about the FUTURE of ONE token counts. Reply with JSON only:
{"kind":"dev"|"burn"|"target"|"up"|"none","x":number|null,"quote":"exact words from the post"}
dev = the developer or team will not sell or dump.
burn = a burn that has NOT happened yet.
target = a future price multiple, like 10x. Put the number in x.
up = the price will go up.
none = anything else: results that already happened ("it ran 50x", "we burned 1M"), how a token works ("20% of fees buy and burn", "every paid scan is burned"), hype with no time ("to the moon", "100x gem"), questions, maybes ("could 10x", "good chance"), lists or rankings of tokens, leveraged trades, news, ads, jokes.
A promise needs a time it will happen by (tonight, Friday, this week, in 3 days, from here) unless it is dev.
dev only counts when the post says the developer or team will not sell, not when the poster talks about their own bag.
quote = the shortest exact words from the post that make the promise, copied character for character. Use "" for none.`

/** Checks the model's reading against the post and the hard rules. Returns the reading, or null if it fails. */
export function checkReading(text, j) {
  if (!j || typeof j !== 'object') return null
  if (j.kind === 'none') return { kind: 'none' }
  if (!['dev', 'burn', 'target', 'up'].includes(j.kind)) return null
  const q = norm(j.quote || '')
  if (q.length < 4 || q.length > 220 || q.endsWith('?') || !norm(text).includes(q)) return null
  if (j.kind !== 'dev' && PAST.test(q)) return null
  if (j.kind === 'dev' && !/\b(sell|selling|sold|dump|dumping|hold|holding|diamond)/.test(q)) return null
  if (j.kind === 'burn' && (!/\bburn/.test(q) || /\b(burned|burnt)\b/.test(q))) return null
  if (j.kind === 'target') {
    const x = Number(j.x)
    if (!(x > 1 && x < 100000) || !new RegExp(`\\b${String(x).replace('.', '\\.')}\\s*x\\b`).test(q)) return null
    if (/\b(could|might|can|if|would|needs? to)\b/.test(q)) return null
    return { kind: 'target', target: x, quote: String(j.quote).trim() }
  }
  return { kind: j.kind, quote: String(j.quote).trim() }
}

/** Asks the model. Returns a checked reading, { kind: 'none' }, or null when the model is off or failed. */
export async function aiRead(text, fetcher = fetch) {
  if (!aiOn()) return null
  try {
    const r = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/${MODEL()}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.CF_AI_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: text.slice(0, 1200) }], max_tokens: 120, temperature: 0 }),
      signal: AbortSignal.timeout(12000),
    }).then((x) => x.json())
    const raw = r?.result?.response ?? r?.result?.choices?.[0]?.message?.content
    const j = typeof raw === 'object' ? raw : JSON.parse(String(raw).match(/\{[\s\S]*\}/)?.[0] ?? 'null')
    return checkReading(text, j)
  } catch { return null }
}

/** The full reading of a call. AI reads first; the hard rules check it; disagreement means no verdict. */
export async function readCall(text, fetcher = fetch) {
  const rules = kindOf(text)
  if (rules.kind === 'none' && /several tokens|leveraged/.test(rules.why || '')) return { ...rules, by: 'rules' }
  if ((text.match(/(^|\s)\d{1,2}[.)]\s/g) || []).length >= 3) return { kind: 'none', final: true, why: 'a list of tokens', by: 'rules' }
  const ai = await aiRead(text, fetcher)
  if (!ai) return { ...rules, by: 'rules' }
  if (ai.kind === 'none') return rules.kind === 'none' ? { ...rules, by: 'ai' } : { kind: 'none', final: true, why: 'unclear promise', by: 'ai' }
  if (rules.kind !== 'none' && (rules.kind !== ai.kind || (ai.kind === 'target' && rules.target !== ai.target))) return { kind: 'none', final: true, why: 'unclear promise', by: 'ai' }
  // A reading the rules didn't make on their own must still pass them on its own sentence: a dev promise
  // names the dev or team; any other promise names when it will happen.
  if (rules.kind === 'none') {
    const q = norm(ai.quote), line = sentences(text.toLowerCase()).map(norm).find((x) => x.includes(q)) || q
    const ok = ai.kind === 'dev' ? /\b(dev|devs|team|creator|founder)s?\b/.test(line) && /(never|won'?t|will not|not|no|aint|ain'?t|isn'?t|not gonna)\s+(be\s+)?(sell|selling|dump|dumping)|not selling|diamond hand/.test(line) : WHEN.test(line) && !PAST.test(line) && !/\b(could|might|chance|maybe|if)\b/.test(line)
    if (!ok) return { kind: 'none', final: true, why: 'unclear promise', by: 'ai' }
  }
  return { ...ai, by: 'ai' }
}
