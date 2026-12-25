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

test('a full week with a stamp makes a Founding Explorer, numbered in the order they finish', () => {
  const { fd, clock, user, stamp } = setup()
  user(1); user(2); user(3)
  fd.started(2, clock.now(), clock.now() + 7 * DAY)
  clock.go(3600)
  fd.started(1, clock.now(), clock.now() + 7 * DAY)
  fd.started(3, clock.now(), clock.now() + 7 * DAY)
  clock.go(DAY); stamp(1); stamp(2) // user 3 never gets a stamp
  assert.equal(fd.check(), 0, 'nobody is done mid-week')
  assert.deepEqual(fd.of(1).week, { until: 1_000_000 + 3600 + 7 * DAY, stamped: true, full: true })
  clock.go(7 * DAY)
  assert.equal(fd.check(), 2)
  assert.equal(fd.of(2).n, 1, 'user 2 finished first')
  assert.equal(fd.of(1).n, 2)
  assert.equal(fd.of(3).n, 0, 'no stamp, no Founding Explorer')
  assert.equal(fd.of(3).left, FOUNDERS - 2)
  assert.equal(fd.check(), 0, 'numbers are given once')
})

test('bringing Qali home early, or a short approval, does not count', () => {
  const { fd, clock, user, stamp } = setup()
  user(1); user(2)
  fd.started(1, clock.now(), clock.now() + 7 * DAY)
  fd.started(2, clock.now(), clock.now() + 2 * DAY)
  stamp(1); stamp(2)
  clock.go(3 * DAY); fd.stopped(1)
  clock.go(5 * DAY)
  assert.equal(fd.check(), 0)
  fd.started(1, clock.now(), clock.now() + 7 * DAY)
  clock.go(DAY); stamp(1); clock.go(7 * DAY)
  assert.equal(fd.check(), 1, 'a second, full week counts')
  assert.equal(fd.of(1).n, 1)
})

test('only 100 places, and nothing outside the practice round', () => {
  const { db, fd, clock, user, stamp } = setup()
  for (let i = 1; i <= FOUNDERS + 5; i++) { user(i); fd.started(i, clock.now(), clock.now() + 7 * DAY); stamp(i) }
  clock.go(8 * DAY)
  assert.equal(fd.check(), FOUNDERS)
  assert.equal(fd.of(FOUNDERS + 1).n, 0)
  assert.equal(fd.of(1).left, 0)
  const main = founders(db, { practice: false, now: clock.now })
  assert.equal(main.check(), 0)
  assert.equal(main.of(1).practice, false)
})
