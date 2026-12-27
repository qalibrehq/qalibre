import { test } from 'node:test'
import assert from 'node:assert/strict'
import { open } from '../src/db.js'
import { journey, reached, streakOf, sizeOf } from '../src/journey.js'

const DAY = 86400
const now = () => Math.floor(Date.now() / 1000)

// A small stand-in for the scout: postcards in a table, and `read` returning whatever the chain "shows" now.
function setup() {
  const db = open(':memory:')
  db.run('CREATE TABLE wanderers (user_id INTEGER PRIMARY KEY, name TEXT, address TEXT, scarf TEXT)')
  db.run('CREATE TABLE trips (id INTEGER PRIMARY KEY, user_id INTEGER, token TEXT, at INTEGER, visitor INTEGER, ok INTEGER)')
  db.run('CREATE TABLE scouts (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT, kind TEXT, at INTEGER, go INTEGER, facts TEXT, src TEXT)')
  const chain = new Map()
  const shape = (r) => r && { ...r, go: !!r.go, facts: JSON.parse(r.facts) }
  const sc = {
    read: async (t) => ({ token: t, ...chain.get(t) }),
    judge: (f) => (f.unread ? { go: false, reasons: ['Qali could not see who holds it.'] } : f.devSold ? { go: false, reasons: ['The builder has already sold.'] } : { go: true, reasons: [] }),
    keepAs: async (f, kind) => shape(db.get('INSERT INTO scouts (token, kind, at, go, facts) VALUES (?,?,?,?,?) RETURNING *', f.token, kind, now(), f.devSold || f.unread ? 0 : 1, JSON.stringify(f))),
    ofToken: (t) => db.all('SELECT * FROM scouts WHERE token = ? ORDER BY id', t).map(shape),
    place: (t) => shape(db.get('SELECT * FROM scouts WHERE token = ? ORDER BY id DESC LIMIT 1', t)),
    get: (id) => shape(db.get('SELECT * FROM scouts WHERE id = ?', id)),
  }
  const first = (t, facts, at = now() - DAY) => { chain.set(t, facts); db.run("INSERT INTO scouts (token, kind, at, go, facts) VALUES (?, 'first', ?, 1, ?)", t, at, JSON.stringify({ token: t, ...facts })) }
  const jr = journey(db, { scouts: sc })
  return { db, sc, jr, chain, first }
}

test('milestones: sizes for tokens and apps, and a month on', () => {
  assert.equal(sizeOf({ holders: 120 }), 120)
  assert.equal(sizeOf({ type: 'app', uses: 40, holders: 900 }), 40)
  assert.deepEqual(reached({ holders: 1500 }, now() - DAY), ['size1000', 'size100'])
  assert.deepEqual(reached({ holders: 20 }, now() - 31 * DAY), ['month'])
  assert.deepEqual(reached({}, now()), [])
})

test('streaks count days in a row, from today or yesterday', () => {
  const t = 100 * DAY + 3600
  assert.equal(streakOf([t, t - DAY, t - 2 * DAY], t), 3)
  assert.equal(streakOf([t - DAY, t - 2 * DAY], t), 2)
  assert.equal(streakOf([t - 3 * DAY], t), 0)
  assert.equal(streakOf([], t), 0)
})

test('Qali goes back to a stamped place once it grows, once per milestone', async () => {
  const { db, jr, chain, first } = setup()
  first('0xA', { holders: 12 })
  first('0xB', { holders: 15 }) // nobody stamped this one: no return
  db.run('INSERT INTO trips (user_id, token, at, visitor, ok) VALUES (1, ?, ?, 3, 1)', '0xA', now() - DAY)
  assert.equal(await jr.returns(), 0) // nothing happened yet
  db.run('DELETE FROM rechecks')
  chain.set('0xA', { holders: 140 })
  assert.equal(await jr.returns(), 1)
  const back = db.get("SELECT * FROM scouts WHERE kind = 'return'")
  assert.equal(back.token, '0xA')
  assert.deepEqual(JSON.parse(back.facts).milestone.key, 'size100')
  assert.equal(JSON.parse(back.facts).milestone.was, 12)
  db.run('DELETE FROM rechecks')
  assert.equal(await jr.returns(), 0) // same milestone, no second postcard
  assert.equal(db.get("SELECT COUNT(*) AS n FROM scouts WHERE token = '0xB' AND kind = 'return'").n, 0)
})

test('a stamped place that no longer passes gets one honest return', async () => {
  const { db, jr, chain, first } = setup()
  first('0xC', { holders: 30 })
  db.run('INSERT INTO trips (user_id, token, at, visitor, ok) VALUES (1, ?, ?, 1, 1)', '0xC', now())
  chain.set('0xC', { holders: 30, devSold: true })
  assert.equal(await jr.returns(), 1)
  assert.equal(JSON.parse(db.get("SELECT facts FROM scouts WHERE kind = 'return'").facts).milestone.key, 'turned')
  db.run('DELETE FROM rechecks')
  assert.equal(await jr.returns(), 0)
})

test('early finders rank by early finds that grew, then stamps; picks only from the map', async () => {
  const { db, jr, first } = setup()
  db.run("INSERT INTO wanderers VALUES (1, 'Ada', '0x1', 'gold'), (2, 'Bo', '0x2', 'plum')")
  first('0xBIG', { holders: 500 })
  first('0xSMALL', { holders: 20 })
  db.run('INSERT INTO trips (user_id, token, at, visitor, ok) VALUES (1, ?, ?, 4, 1)', '0xBIG', now())
  db.run('INSERT INTO trips (user_id, token, at, visitor, ok) VALUES (2, ?, ?, 40, 1)', '0xBIG', now())
  db.run('INSERT INTO trips (user_id, token, at, visitor, ok) VALUES (2, ?, ?, 1, 1)', '0xSMALL', now())
  const r = jr.ranking()
  assert.deepEqual(r.map((x) => [x.name, x.early, x.stamps]), [['Ada', 1, 1], ['Bo', 0, 2]])
  assert.equal(jr.rankOf(2).rank, 2)
  // Ada has been to BIG, so only SMALL is on her map.
  assert.deepEqual(jr.map(1).map((s) => s.token), ['0xSMALL'])
  assert.throws(() => jr.pick(1, '0xBIG'), /not on today/)
  jr.pick(1, '0xsmall')
  assert.equal(jr.picked(1), '0xSMALL')
})

test('a failed read never becomes a "turned back" return, and a big place on day one is not "it grew"', async () => {
  const { db, jr, chain, first } = setup()
  first('0xD', { holders: 40 })
  first('0xE', { holders: 250 })
  for (const t of ['0xD', '0xE']) db.run('INSERT INTO trips (user_id, token, at, visitor, ok) VALUES (1, ?, ?, 2, 1)', t, now())
  chain.set('0xD', { unread: true })
  chain.set('0xE', { holders: 260 })
  assert.equal(await jr.returns(5), 0)
  assert.equal(db.get("SELECT COUNT(*) AS n FROM scouts WHERE kind = 'return'").n, 0)
  db.run('DELETE FROM rechecks')
  chain.set('0xE', { holders: 1200 })
  assert.equal(await jr.returns(5), 1)
  assert.equal(JSON.parse(db.get("SELECT facts FROM scouts WHERE kind = 'return'").facts).milestone.key, 'size1000')
})

test('taste: picks teach a Qali what its owner likes, and it changes the order only after three', async () => {
  const { tasteOf, traits } = await import('../src/journey.js')
  const app = { facts: { type: 'app', uses: 20, ageHours: 3 } }
  const tok = { facts: { holders: 400, ageHours: 60 } }
  assert.deepEqual(traits(app), { kind: 'app', age: 'new', crowd: 'quiet' })
  assert.deepEqual(traits(tok), { kind: 'token', age: 'settled', crowd: 'busy' })
  const t = now()
  const two = tasteOf([{ traits: traits(app), at: t }, { traits: traits(app), at: t }])
  assert.equal(two.ready, false)
  assert.deepEqual(two.lean, [])
  const three = tasteOf([1, 2, 3].map(() => ({ traits: traits(app), at: t })))
  assert.equal(three.ready, true)
  assert.deepEqual(three.lean, ['apps', 'brand-new launches', 'quiet early spots'])
  assert.ok(three.score(app) > three.score(tok))
  // Old picks fade: three app picks a year ago lose to two token picks today.
  const faded = tasteOf([...[1, 2, 3].map(() => ({ traits: traits(app), at: t - 365 * DAY })), ...[1, 2].map(() => ({ traits: traits(tok), at: t }))])
  assert.ok(faded.score(tok) > faded.score(app))
})

test('taste: the map follows what was picked, and forgetting resets it', async () => {
  const { db, jr, first } = setup()
  first('0xT1', { holders: 300, ageHours: 50 })
  first('0xA1', { type: 'app', uses: 12, ageHours: 2 })
  first('0xA2', { type: 'app', uses: 15, ageHours: 4 })
  first('0xA3', { type: 'app', uses: 9, ageHours: 5 })
  first('0xA4', { type: 'app', uses: 30, ageHours: 6 })
  first('0xT2', { holders: 500, ageHours: 70 }, now() - 10) // newest
  for (const t of ['0xA1', '0xA2', '0xA3']) { jr.pick(1, t); db.run('INSERT INTO trips (user_id, token, at, visitor, ok) VALUES (1, ?, ?, 5, 1)', t, now()) }
  assert.equal(jr.taste(1).ready, true)
  assert.equal(jr.map(1)[0].token, '0xA4') // an app comes first, though a token is newer
  jr.forget(1)
  assert.equal(jr.taste(1).n, 0)
  assert.equal(jr.map(1)[0].token, '0xT2') // back to newest first
})

test('a busy builder is a note, a spray of small contracts turns Qali back', async () => {
  const { checkPlace } = await import('../src/gate.js')
  const base = { uses: 40, swap: null, lookalike: false }
  const builder = checkPlace({ ...base, deployerNew: 12, size: 17613 })
  assert.equal(builder.go, true)
  assert.ok(builder.flags.some((x) => /still building/.test(x)))
  const spray = checkPlace({ ...base, deployerNew: 38, size: 746 })
  assert.equal(spray.go, false)
  assert.ok(spray.reasons.some((x) => /sprayed out 38 small contracts/.test(x)))
  assert.equal(checkPlace({ ...base, deployerNew: 3, size: 746 }).go, true)
})
