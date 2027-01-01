// Share cards: the picture X, Telegram and others show under a qalibre.app link. 1200x630, drawn on the server with
// satori (layout to SVG) and resvg (SVG to PNG). A postcard gets its own card; the send and builders pages get theirs.
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import jpeg from 'jpeg-js'
import { readFileSync } from 'node:fs'
import { factLines, said, placeName } from './wander-site.js'

const file = (p) => readFileSync(new URL(`../assets/${p}`, import.meta.url))
const FONTS = [
  { name: 'B', data: file('fonts/bricolage-grotesque-latin-500-normal.woff'), weight: 500 },
  { name: 'B', data: file('fonts/bricolage-grotesque-latin-800-normal.woff'), weight: 800 },
  { name: 'M', data: file('fonts/ibm-plex-mono-latin-500-normal.woff'), weight: 500 },
]
const C = { paper: '#FBF8F1', ink: '#0B1B3F', blue: '#1D5BEA', mute: '#5B6478', line: '#E6DFD0', ok: '#12805C', no: '#C2412D', cream: '#FFE7A8' }
const uri = (buf, type) => `data:${type};base64,${buf.toString('base64')}`
const AVATAR = uri(file('brand/avatar.png'), 'image/png')
const QALI = { show: uri(file('wander/card-qali-show.png'), 'image/png'), idle: uri(file('wander/card-qali-idle.png'), 'image/png'), wave: uri(file('wander/card-qali-wave.png'), 'image/png') }
const SCENE = Object.fromEntries(['market', 'harbour', 'garden'].map((n) => [n, uri(file(`wander/card-${n}.jpg`), 'image/jpeg')]))

const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((c) => c !== null && c !== false && c !== '') } })
const img = (src, style) => ({ type: 'img', props: { src, style } })
const clip = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t)
// Only characters the card fonts can draw: emoji and other scripts would show as empty boxes.
const drawable = (t) => String(t || '').replace(/[^\x20-\x7E\u00A0-\u024F\u2018-\u201D\u2026]/g, '').replace(/\s+/g, ' ').trim()

const draw = async (tree) => new Resvg(await satori(tree, { width: 1200, height: 630, fonts: FONTS }), { fitTo: { mode: 'width', value: 1200 } }).render()
const render = async (tree) => (await draw(tree)).asPng()
/** Postcard cards carry a painting, which PNG keeps at half a megabyte; as JPEG the same card is a fraction of that,
 *  and every share, preview and visit downloads it, so it is most of what the site sends. */
const renderJpeg = async (tree) => { const r = await draw(tree); return jpeg.encode({ data: r.pixels, width: r.width, height: r.height }, 88).data }

const brand = (color) => h('div', { alignItems: 'center' },
  img(AVATAR, { width: 46, height: 46, borderRadius: 23, marginRight: 14 }),
  h('div', { fontSize: 28, fontWeight: 800, letterSpacing: -0.6, color }, 'qalibre.app'))

/** A postcard's card: the painting, what Qali said, and the first facts. */
export async function postcardCard(s, art = null) {
  const pic = art ? uri(Buffer.from(art, 'base64'), 'image/jpeg') : SCENE[s.scene] || SCENE.harbour
  const name = clip(drawable(placeName(s)) || 'A new place', 34)
  // On a turned-back card, the reasons Qali turned back are marked red.
  const bad = new Set((s.reasons || []).map((r) => r.replace(/\.$/, '')))
  // The card keeps three facts. The sell test is the one people trust most, so it always makes the cut when it ran.
  const all = factLines(s), sale = all.find(([t]) => t.startsWith('Qali tried selling'))
  const lines = (sale && !all.slice(0, 3).includes(sale) ? [...all.slice(0, 2), sale] : all.slice(0, 3)).map(([t, c]) => [t, bad.has(t) ? 'bad' : c])
  const back = s.kind === 'return'
  const tone = s.go ? C.ok : C.no
  const stamp = s.go ? (back ? ['BACK', 'Still fine', 'ON CHAIN'] : ['CHECKS', 'Passed', 'ON CHAIN']) : ['QALI', 'Turned back', 'ON CHAIN']
  const words = clip(drawable(said(s)), name.length > 18 ? 110 : 150)
  return renderJpeg(h('div', { width: 1200, height: 630, background: C.paper, fontFamily: 'B', color: C.ink, padding: 40 },
    h('div', { width: 550, height: 550, borderRadius: 28, overflow: 'hidden', position: 'relative' },
      img(pic, { width: 550, height: 550, objectFit: 'cover' }),
      // Qali in the picture, as on every postcard on the site: holding the postcard up when it went in, standing when it turned back.
      h('div', { position: 'absolute', left: 0, bottom: 0, width: 550, height: 120, backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,.28) 100%)' }),
      img(s.go ? QALI.show : QALI.idle, { position: 'absolute', right: -6, bottom: -14, width: 270, height: 270 }),
      // The postage stamp, as on the site.
      h('div', { position: 'absolute', right: 24, top: 24, width: 136, height: 136, borderRadius: 68, background: 'rgba(251,248,241,.94)', border: `3px solid ${tone}`, alignItems: 'center', justifyContent: 'center', transform: 'rotate(-10deg)' },
        h('div', { width: 118, height: 118, borderRadius: 59, border: `1.5px dashed ${tone}`, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: tone },
          h('div', { fontFamily: 'M', fontSize: 12, letterSpacing: 2 }, stamp[0]),
          h('div', { fontSize: stamp[1].length > 7 ? 17 : 27, fontWeight: 800, letterSpacing: -0.6, marginTop: 2, marginBottom: 2 }, stamp[1]),
          h('div', { fontFamily: 'M', fontSize: 12, letterSpacing: 2 }, stamp[2])))),
    h('div', { flexDirection: 'column', width: 530, height: 550, marginLeft: 44, paddingTop: 8 },
      h('div', { fontFamily: 'M', fontSize: 17, letterSpacing: 3, color: C.blue }, back ? 'QALI WENT BACK · ROBINHOOD CHAIN' : 'FROM QALI · ROBINHOOD CHAIN'),
      h('div', { alignItems: 'flex-end', marginTop: 18, flexWrap: 'wrap' },
        h('div', { fontSize: name.length > 18 ? 50 : name.length > 12 ? 58 : 66, fontWeight: 800, letterSpacing: -2.2, lineHeight: 1.04, marginRight: 14 }, name),
        drawable(s.symbol) ? h('div', { fontFamily: 'M', fontSize: 22, color: C.mute, marginBottom: 6 }, '$' + clip(drawable(s.symbol), 12)) : null),
      h('div', { fontSize: name.length > 18 ? 25 : 27, fontWeight: 500, lineHeight: 1.38, letterSpacing: -0.3, marginTop: 22, color: C.ink }, words),
      h('div', { flexDirection: 'column', marginTop: 22, borderTop: `2px solid ${C.line}`, paddingTop: 16 },
        lines.map(([t, c]) => h('div', { alignItems: 'center', fontSize: 21, color: C.mute, marginBottom: 9 },
          h('div', { width: 10, height: 10, borderRadius: 5, marginRight: 14, background: c === 'bad' ? C.no : c === 'good' ? C.ok : '#B9B2A3' }), clip(t, 44)))),
      h('div', { marginTop: 'auto' }, brand(C.ink)))))
}

// The page cards, in the blue of the X header: a big line, one sentence under it, Qali on the right.
const PAGES = {
  go: { eyebrow: 'SEND QALI · NO ACCOUNT NEEDED', a: 'Send Qali', b: 'anywhere.', sub: 'Paste any token, app or collection on Robinhood Chain. Qali is back with a postcard in seconds.' },
  builders: { eyebrow: 'FOR BUILDERS ON ROBINHOOD CHAIN', a: 'Get your token', b: 'checked by Qali.', sub: 'Free for every builder: a postcard of what Qali found, a badge for your site, and an open API.' },
}
const pageCache = new Map()
/** The card for a page, drawn once and kept: paper, a big line, one sentence, and Qali waving. */
export async function pageCard(key) {
  const p = PAGES[key]
  if (!p) return null
  if (!pageCache.has(key)) pageCache.set(key, render(h('div', { width: 1200, height: 630, background: C.paper, fontFamily: 'B', color: C.ink, position: 'relative', padding: '0 80px', alignItems: 'center' },
    h('div', { position: 'absolute', left: 740, top: 80, width: 480, height: 480, borderRadius: 235, backgroundImage: 'radial-gradient(circle, rgba(29,91,234,.16) 0%, rgba(29,91,234,0) 70%)' }),
    img(QALI.wave, { position: 'absolute', left: 770, top: 100, width: 400, height: 446 }),
    h('div', { flexDirection: 'column', width: 700 },
      h('div', { fontFamily: 'M', fontSize: 19, letterSpacing: 4, color: C.blue }, p.eyebrow),
      h('div', { fontSize: 88, fontWeight: 800, letterSpacing: -3.6, lineHeight: 1.02, marginTop: 24 }, p.a),
      h('div', { fontSize: 88, fontWeight: 800, letterSpacing: -3.6, lineHeight: 1.02, color: C.blue }, p.b),
      h('div', { fontSize: 28, fontWeight: 500, lineHeight: 1.42, letterSpacing: -0.3, marginTop: 28, color: C.mute, width: 660 }, p.sub),
      h('div', { marginTop: 40 }, brand(C.ink))))))
  return pageCache.get(key)
}
