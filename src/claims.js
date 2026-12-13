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

export function kindOf(text) {
  const t = text.toLowerCase()
  const x = t.match(/(\d+(?:\.\d+)?)\s*x\b/)
  if (/\b(dev|devs|team|creator|founder)s?\b/.test(t) && /(never|won'?t|will not|not|no)\s+(sell|selling|dump|dumping)|\bhold(ing)?\b|\bdiamond\b|\bnot selling\b/.test(t))
    return { kind: 'dev' }
  if (/\bburn(ing|ed|s)?\b/.test(t)) return { kind: 'burn' }
  if (x && Number(x[1]) > 1) return { kind: 'target', target: Number(x[1]) }
  if (/\b(moon|pump|send(ing)?|higher|up only|going up|ripping|bullish|lfg)\b/.test(t)) return { kind: 'up' }
  return { kind: 'none' }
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
          { role: 'system', content: 'Classify a crypto post. Reply with JSON only: {"kind":"dev"|"burn"|"target"|"up"|"none","x":number|null}. dev = says the developer/team will not sell. burn = promises a token burn. target = promises a price multiple (x). up = says the price will rise. none = anything else.' },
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
