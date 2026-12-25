import { test } from 'node:test'
import assert from 'node:assert/strict'
import { open } from '../src/db.js'
import { founders, FOUNDERS } from '../src/founders.js'

const DAY = 86400
function setup() {
  const db = open(':memory:')
  db.run('CREATE TABLE wanderers (user_id INTEGER PRIMARY KEY, name TEXT, address TEXT)')
  db.run('CREATE TABLE permits (user_id INTEGER PRIMARY KEY, permission TEXT, until INTEGER, at INTEGER)')
  db.run('CREATE TABLE trips (id INTEGER PRIMARY KEY, user_id INTEGER, token TEXT, at INTEGER, ok INTEGER)')
  let t = 1_000_000
  const clock = { now: () => t, go: (s) => { t += s } }
  const fd = founders(db, { practice: true, now: clock.now })
  const user = (id) => db.run('INSERT INTO wanderers VALUES (?,?,?)', id, 'Q' + id, '0x' + String(id).padStart(40, '0'))
  const stamp = (id) => db.run('INSERT INTO trips (user_id, token, at, ok) VALUES (?,?,?,1)', id, 'p' + Math.random(), t)
  return { db, fd, clock, user, stamp }
}

test('three days and three stamps makes a Founding Explorer, numbered in the order they finish', () => {
  const { fd, clock, user, stamp } = setup()
  user(1); user(2); user(3)
  fd.started(2, clock.now(), clock.now() + 7 * DAY)
  clock.go(3600)
  fd.started(1, clock.now(), clock.now() + 7 * DAY)
  fd.started(3, clock.now(), clock.now() + 7 * DAY)
  stamp(1); stamp(2); stamp(3); clock.go(DAY); stamp(1); stamp(2); stamp(3); stamp(1); stamp(2) // user 3 has only two
  assert.equal(fd.check(), 0, 'nobody is done before day three')
  assert.equal(fd.of(1).week.stamps, 3)
  assert.equal(fd.of(3).week.stamps, 2)
  clock.go(2 * DAY)
  assert.equal(fd.check(), 2)
  assert.equal(fd.of(2).n, 1, 'user 2 started first, so reached day three first')
  assert.equal(fd.of(1).n, 2)
  assert.equal(fd.of(3).n, 0, 'two stamps are not enough')
  assert.equal(fd.of(3).left, FOUNDERS - 2)
  stamp(3); clock.go(3600)
  assert.equal(fd.check(), 1, 'the third stamp later in the week still counts')
  assert.equal(fd.of(3).n, 3)
  assert.equal(fd.check(), 0, 'numbers are given once')
})

test('bringing Qali home before day three, or a short approval, does not count', () => {
  const { fd, clock, user, stamp } = setup()
  user(1); user(2); user(3)
  fd.started(1, clock.now(), clock.now() + 7 * DAY)
  fd.started(2, clock.now(), clock.now() + 2 * DAY)
  fd.started(3, clock.now(), clock.now() + 7 * DAY)
  for (const u of [1, 2, 3]) { stamp(u); stamp(u); stamp(u) }
  clock.go(2 * DAY); fd.stopped(1)
  clock.go(2 * DAY); fd.stopped(3) // after day three: already earned
  clock.go(4 * DAY)
  assert.equal(fd.check(), 1)
  assert.equal(fd.of(3).n, 1)
  fd.started(1, clock.now(), clock.now() + 7 * DAY)
  stamp(1); stamp(1); stamp(1); clock.go(3 * DAY)
  assert.equal(fd.check(), 1, 'a second try counts')
  assert.equal(fd.of(1).n, 2)
  assert.equal(fd.of(2).n, 0)
})

test('only 100 places, and nothing outside the practice round', () => {
  const { db, fd, clock, user, stamp } = setup()
  for (let i = 1; i <= FOUNDERS + 5; i++) { user(i); fd.started(i, clock.now(), clock.now() + 7 * DAY); stamp(i); stamp(i); stamp(i) }
  clock.go(4 * DAY)
  assert.equal(fd.check(), FOUNDERS)
  assert.equal(fd.of(FOUNDERS + 1).n, 0)
  assert.equal(fd.of(1).left, 0)
  const main = founders(db, { practice: false, now: clock.now })
  assert.equal(main.check(), 0)
  assert.equal(main.of(1).practice, false)
})
