// Receipt pictures: the slip hanging from the printer's slot, the verdict beside it. 1200x630, the size X and
// Telegram show in full. Drawn with satori (layout to SVG) and resvg (SVG to PNG): no browser on the server.
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import { readFileSync } from 'node:fs'
import { VERDICT } from './verdict.js'
import { pretty, span } from './pages.js'

const font = (f) => readFileSync(new URL(`../assets/fonts/${f}`, import.meta.url))
const FONTS = [
  { name: 'B', data: font('bricolage-grotesque-latin-500-normal.woff'), weight: 500 },
  { name: 'B', data: font('bricolage-grotesque-latin-800-normal.woff'), weight: 800 },
  { name: 'M', data: font('ibm-plex-mono-latin-400-normal.woff'), weight: 400 },
  { name: 'M', data: font('ibm-plex-mono-latin-500-normal.woff'), weight: 500 },
]
const C = { ink: '#16181C', teal: '#0E7C66', red: '#D8432B', cream: '#EDE6D9', paper: '#FFFEF9', mute: '#6B6456', line: '#CFC6B5', led: '#3BE3B9', ledr: '#FF5A3C' }
const TONE = { held: C.teal, broke: C.red, recorded: C.ink, watching: C.teal }
const LEAD = { held: 'Held up.', broke: 'Didn’t hold.', recorded: 'On record.', watching: 'Watching.' }

// Calls come in every language. When a post uses a script the bundled fonts don't cover, fetch just
// those characters from Google Fonts (a text= subset is a few kilobytes), cache them, and add them as
// fallback fonts for that one card.
// The script is read from the characters themselves; satori's language guess is often 'unknown'.
const scriptOf = (t) =>
  /[\u3040-\u30ff]/.test(t) ? 'Noto Sans JP' : /[\uac00-\ud7af\u1100-\u11ff]/.test(t) ? 'Noto Sans KR'
    : /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/.test(t) ? 'Noto Sans SC' : /[\u0e00-\u0e7f]/.test(t) ? 'Noto Sans Thai'
    : /[\u0600-\u06ff]/.test(t) ? 'Noto Sans Arabic' : /[\u0590-\u05ff]/.test(t) ? 'Noto Sans Hebrew' : /[\u0900-\u097f]/.test(t) ? 'Noto Sans Devanagari' : null
const glyphCache = new Map()
/** Fonts covering the characters of `text` that the bundled fonts lack, fetched as a small subset. */
async function extraFonts(text) {
  const chars = [...new Set([...text].filter((c) => c.codePointAt(0) > 0x24f && !/\p{Extended_Pictographic}/u.test(c)))].join('')
  const family = scriptOf(chars)
  if (!chars || !family) return []
  const key = family + '|' + chars
  if (!glyphCache.has(key)) {
    glyphCache.set(key, (async () => {
      try {
        const css = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@500;800&text=${encodeURIComponent(chars)}`, { signal: AbortSignal.timeout(6000) }).then((r) => r.text())
        const out = []
        for (const m of css.matchAll(/font-weight: (\d+);\s*src: url\(([^)]+)\) format\('(?:truetype|opentype)'\)/g)) {
          const r = await fetch(m[2], { signal: AbortSignal.timeout(6000) })
          if (r.ok && /font|octet/.test(r.headers.get('content-type') || '')) out.push({ name: family, data: await r.arrayBuffer(), weight: Number(m[1]), style: 'normal' })
        }
        return out
      } catch { return [] }
    })())
    if (glyphCache.size > 300) glyphCache.delete(glyphCache.keys().next().value)
  }
  return glyphCache.get(key)
}

// A tiny element builder: h('div', style, ...children). Satori wants display:flex on anything with several children.
const h = (type, style = {}, ...children) => {
  const kids = children.flat().filter((c) => c !== null && c !== undefined && c !== false)
  return { type, props: { style: { display: 'flex', ...style }, children: kids.length === 1 ? kids[0] : kids } }
}
const fmt = (n) => Number(n).toLocaleString('en-US')
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`

const kv = (k, v, color = C.ink) =>
  h('div', { justifyContent: 'space-between', width: '100%', fontFamily: 'M', fontSize: 15, padding: '3px 0' }, h('span', { color: C.mute }, k), h('span', { color, fontWeight: 500 }, v))
const rule = () => h('div', { width: '100%', height: 0, borderTop: `1.5px dashed ${C.line}`, margin: '12px 0' })
const barcode = () =>
  h('div', { height: 34, alignItems: 'stretch', marginTop: 14 }, ...Array.from({ length: 44 }, (_, i) => h('div', { width: [1, 2, 1, 3, 1, 2, 2, 1][i % 8], marginRight: [2, 1, 3, 1, 2, 2, 1, 3][(i * 3) % 8], background: C.ink })))

function slip(w, j, base) {
  const state = j ? j.verdict : 'watching'
  const tone = (t) => (t === 'bad' ? C.red : t === 'good' ? C.teal : C.ink)
  return h('div', { position: 'absolute', left: 92, top: 0, width: 400, flexDirection: 'column', alignItems: 'center', background: C.paper, padding: '40px 30px 26px', boxShadow: '0 18px 40px rgba(60,45,25,.18)' },
    h('div', { fontFamily: 'M', fontSize: 14, letterSpacing: 2, color: C.mute }, `RECEIPT NO. ${String(w.id).padStart(4, '0')}`),
    h('div', { fontFamily: 'B', fontWeight: 800, fontSize: 30, letterSpacing: -1, margin: '2px 0' }, 'qalibre'),
    h('div', { fontFamily: 'M', fontSize: 13, color: C.mute }, 'robinhood chain · 4663'),
    rule(),
    kv('CALLER', clip(w.caller, 22)),
    kv('TOKEN', `$${clip(w.symbol, 14)}`),
    kv('LOCKED', `blk ${fmt(w.lock_block)}`),
    h('div', { fontFamily: 'M', fontSize: 13, letterSpacing: 2, color: C.mute, margin: '12px 0 6px' }, j ? `· · ${span(w.check_time - w.lock_time)} LATER · ·` : '· · · WATCHING · · ·'),
    ...(j ? j.facts.slice(0, 3).map(([k, v, t]) => kv(k, clip(v, 26), tone(t))) : [kv('comes back', new Date(w.due * 1000).toUTCString().slice(5, 22))]),
    w.copy_of ? h('div', { width: '100%', marginTop: 10, padding: '8px 10px', background: '#E3F1EC', color: C.teal, fontFamily: 'M', fontSize: 13 }, `COPY · first $${clip(w.symbol, 10)} was ${short(w.copy_of)}`) : null,
    h('div', { marginTop: 18, padding: '6px 16px', border: `4px solid ${TONE[state]}`, borderRadius: 8, color: TONE[state], fontFamily: 'B', fontWeight: 800, fontSize: 30, letterSpacing: 1, transform: 'rotate(-6deg)', marginBottom: 14 }, j ? VERDICT[j.verdict] : 'WATCHING'),
    j ? kv('CHECKED', `blk ${fmt(w.check_block)}`) : null,
    barcode(),
    h('div', { fontFamily: 'M', fontSize: 12, color: C.mute, marginTop: 6 }, `${base}/r/${w.id}`),
  )
}

/** PNG of a receipt (j = judge result) or of a call still being watched (j = null). */
export async function receiptCard(w, j, baseUrl) {
  const base = baseUrl.replace(/^https?:\/\//, '')
  const state = j ? j.verdict : 'watching'
  const claim = clip(pretty(w).split('\n')[0], 110)
  const eye = state === 'broke' ? C.ledr : C.led
  const tree = h('div', { width: 1200, height: 630, background: C.cream, position: 'relative', fontFamily: 'B', color: C.ink },
    slip(w, j, base),
    // The printer's mouth the slip feeds out of, drawn over the slip's top edge.
    h('div', { position: 'absolute', left: 72, top: -12, width: 440, height: 26, borderRadius: 13, background: C.ink }),
    h('div', { position: 'absolute', left: 580, top: 92, width: 560, flexDirection: 'column' },
      h('div', { fontSize: 92, fontWeight: 800, letterSpacing: -4, lineHeight: 1, color: TONE[state] }, LEAD[state]),
      h('div', { fontSize: 34, fontWeight: 500, lineHeight: 1.25, letterSpacing: -0.6, marginTop: 30 }, `“${claim}”`),
      h('div', { fontFamily: 'M', fontSize: 19, color: C.mute, marginTop: 22 }, `${clip(w.caller, 24)} on $${clip(w.symbol, 14)}`),
    ),
    h('div', { position: 'absolute', left: 580, bottom: 52, width: 560, justifyContent: 'space-between', alignItems: 'center' },
      h('div', { fontFamily: 'M', fontSize: 16, color: C.mute }, j ? `blk ${fmt(w.lock_block)} to ${fmt(w.check_block)}` : `locked at blk ${fmt(w.lock_block)}`),
      h('div', { alignItems: 'center', fontSize: 26, fontWeight: 800, letterSpacing: -0.8 },
        h('div', { width: 40, height: 28, borderRadius: 10, background: '#F7F2E8', border: `1px solid ${C.line}`, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
          h('div', { width: 26, height: 13, borderRadius: 5, background: '#0D1112', alignItems: 'center', justifyContent: 'center' },
            h('div', { width: 6, height: 3, borderRadius: 2, background: eye, marginRight: 5 }), h('div', { width: 6, height: 3, borderRadius: 2, background: eye }))),
        'qalibre'),
    ),
  )
  const extra = await extraFonts(`${w.claim} ${w.caller} ${w.symbol}`)
  const svg = await satori(tree, { width: 1200, height: 630, fonts: [...FONTS, ...extra] })
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng()
}
