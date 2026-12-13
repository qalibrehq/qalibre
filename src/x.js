// Reading a public X post without the paid API. X's oEmbed endpoint (the one websites use to embed
// posts) gives the text and the author; the post's ID gives the exact time it was posted, because X
// IDs are snowflakes with the millisecond timestamp in their top bits.

const X_EPOCH = 1288834974657n

/** The post ID and handle from any x.com or twitter.com post link, or null. */
export function parsePostUrl(s) {
  const m = String(s || '').trim().match(/^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(\w{1,15})\/status(?:es)?\/(\d{5,25})/i)
  return m ? { handle: m[1], id: m[2] } : null
}

/** Seconds since 1970 when the post went out, read from its ID. */
export const postedAt = (id) => Number(((BigInt(id) >> 22n) + X_EPOCH) / 1000n)

const decode = (s) =>
  s.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&mdash;/g, '—').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))

/** { id, handle, name, text, time } for a public post, or { error } when it can't be read. */
export async function readPost(link) {
  const p = parsePostUrl(link)
  if (!p) return { error: 'That doesn’t look like a link to a post on X. Copy it from the post’s share menu: it looks like x.com/name/status/123…' }
  const url = `https://x.com/${p.handle}/status/${p.id}`
  let j = null
  try {
    const r = await fetch(`https://publish.twitter.com/oembed?omit_script=1&dnt=1&url=${encodeURIComponent(url)}`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; qalibre)' }, signal: AbortSignal.timeout(10000) })
    if (r.ok) j = await r.json()
  } catch {}
  if (!j?.html) return { error: 'Qalibre couldn’t read that post. It may be deleted, from a private account, or age-restricted.' }
  const body = j.html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? ''
  const handle = j.author_url?.split('/').pop() || p.handle
  return { id: p.id, handle, name: j.author_name || handle, text: decode(body).trim(), time: postedAt(p.id), url: `https://x.com/${handle}/status/${p.id}` }
}
