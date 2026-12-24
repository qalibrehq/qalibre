// A Qali visit: the facts come from the chain (inspect.js, holders.js) and are never written by a model.
// The model only writes the story in Qali's voice and imagines the place Qali visited, so every visit
// reads and looks different while every number stays exact.
import { aiOn } from './claims.js'
import { check } from './gate.js'

const TEXT = () => process.env.CF_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
const IMAGE = () => process.env.CF_IMAGE_MODEL || '@cf/black-forest-labs/flux-1-schnell'
const run = (model, body, ms = 30000) =>
  fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/${model}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.CF_AI_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  }).then((r) => r.json())

/** Which kind of keepsake this visit becomes, decided by the facts alone. */
export function format(f) {
  if (f.devLaunches >= 5 && f.devRugRate >= 0.8) return 'wanted' // serial launcher who keeps selling
  if (f.holders === 0 || (f.buyers <= 1 && f.ageHours > 6)) return 'closed' // nobody left, or nobody came
  if (!check(f).go) return 'turnedback' // a check failed, so Qali turned back at the edge of town
  if (f.holders >= 100 && !f.devSold && f.top10 < 35) return 'golden' // a real crowd and a dev who stayed
  if (f.ageHours >= 24 * 6) return 'journal' // the week-later return
  return 'postcard'
}

const MOOD = {
  postcard: 'warm, sunny, curious, a fresh place worth a look',
  golden: 'bright, celebratory, a busy lively town, golden light',
  turnedback: 'seen from the road outside town, gates half shut, overcast, a path leading back home',
  wanted: 'dusty frontier town, a wanted poster on a wall, tense',
  closed: 'empty, quiet, shutters down, a closed sign, abandoned at dusk',
  journal: 'reflective, a return trip a week later, evening light',
}

const STORY = `You are Qali, a small explorer with a straw hat and a magnifying-glass head who visits every new place on Robinhood Chain and writes home about it.
Write exactly 2 short sentences about your visit, first person, warm and witty, like a postcard home. At most 32 words in total. Plain words, no cliches. The second sentence must tell the single most important observation in a vivid, specific way.
Never write any number, percentage, price or amount. Never give financial advice. Never say buy or sell.
Do not invent facts: use only the observations given. Reply with the sentences only.`

const SCENE = `Turn a crypto token into a place a tiny explorer could visit. Reply with one sentence describing the scene for an illustrator:
the setting inspired by the token's name, its mood, time of day and light. Describe only the place: no people, characters, creatures, robots, crowds, text, letters or logos. Under 40 words.`

const STYLE = 'tilt-shift miniature diorama, handcrafted clay and painted wood, soft global illumination, rich colour, shallow depth of field, premium 3D render'

/** Plain observations the story may use, built from the facts only. */
export function observations(f) {
  const o = []
  if (f.holders >= 100) o.push('the place was crowded with real visitors')
  else if (f.holders >= 10) o.push('a small group of real visitors')
  else o.push('almost nobody was there')
  if (f.devSold) o.push('the founder had already left town with their share')
  else if (f.dev > 0) o.push('the founder was still around')
  if (f.livePowers?.length) o.push('the owner keeps keys that can change the rules: ' + f.livePowers.map((p) => p.label.toLowerCase()).join(', '))
  else o.push('nobody holds special keys over the rules here')
  if (f.top10 >= 60) o.push('a handful of wallets own most of it')
  if (f.flippers >= 5) o.push('bots were buying and flipping fast')
  if (f.devLaunches >= 5) o.push(`the founder has opened many places before`)
  return o
}

/** Story and scene from the model. A story with any digit is thrown away, so no number can come from the model. */
export async function imagine(f) {
  if (!aiOn()) return null
  const fmt = format(f)
  const obs = observations(f)
  const user = `Token: ${f.name} (${f.symbol}). Mood: ${MOOD[fmt]}. Most important observation: ${obs.find((o) => /founder|keys over|handful|opened many|bots/.test(o)) || obs[0]}. Other observations: ${obs.join('; ')}.${fmt === 'turnedback' ? ' Qali did not go in: it turned back at the edge of town and is heading home.' : ''}`
  const [s, c] = await Promise.all([
    run(TEXT(), { messages: [{ role: 'system', content: STORY }, { role: 'user', content: user }], max_tokens: 160, temperature: 0.9 }).catch(() => null),
    run(TEXT(), { messages: [{ role: 'system', content: SCENE }, { role: 'user', content: user }], max_tokens: 80, temperature: 0.9 }).catch(() => null),
  ])
  const text = (r) => String(r?.result?.response ?? '').trim().replace(/^"|"$/g, '')
  let story = text(s)
  if (!story || story.split(/\s+/).length > 40 || /\d/.test(story) || /\b(buy|sell|invest)\b/i.test(story)) story = null
  const scene = text(c) || `a small town named after ${f.name}`
  return { format: fmt, story, scene }
}

/** The illustration: the place only. The real Qali render is placed into it afterwards, so the character never drifts off-model. Returns PNG/JPEG bytes as base64, or null. */
export async function paint(scene) {
  if (!aiOn()) return null
  const r = await run(IMAGE(), { prompt: `${scene}. ${STYLE}. deserted, completely empty of people and figures, blank unlettered signs, wide shot with a clear empty patch of ground in the lower left foreground`, steps: 8 }, 60000).catch(() => null)
  return r?.result?.image ?? null
}
