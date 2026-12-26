// Qali explores. The scout (scout.js) discovers what is new on Robinhood Chain and checks it; this is the next step:
// a Qali whose owner let it explore goes into places that passed every check and stamps them in its Passport,
// from its own account, as visitor number N. A place that failed any check is never visited.
//
// Safety, enforced on-chain by the owner's Kernel account and not by this server:
//   - the owner approves with their passkey a permission for Qali's trip key that can call one function only,
//     Passport.stamp and Trips.bring (taking home what a claimed place gives), and nothing else: no tokens,
//     no approvals, no transfers. A builder's action is called by the Trips contract, never by the Qali's account;
//   - the permission ends on its own (at most eight days); the owner approves again to keep exploring.
// The trip key is derived here from a server secret and the person's id, so nothing secret is stored per person.
import { createHmac } from 'node:crypto'
import { parseAbi, encodeFunctionData, decodeEventLog, getAddress, createWalletClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { clientFor, chain, onTrip, go } from './trip.js'
import { TRIPS_ABI } from './places.js'

const now = () => Math.floor(Date.now() / 1000)
const DAY = 86400
export const PASSPORT_ABI = parseAbi([
  'function stamp(address place) returns (uint256)',
  'function stampOf(address explorer, address place) view returns (uint64 at, uint64 visitor)',
  'event Stamped(address indexed explorer, address indexed place, uint256 visitor, uint256 at)',
])
/** The longest an owner can let Qali explore before approving again. */
export const MAX_DAYS = 8

/** What a serialized permission allows, read without trusting it: the calls it permits and when it ends. */
export function readPermission(serialized) {
  const p = JSON.parse(Buffer.from(serialized, 'base64').toString('utf8'))
  const policies = p.permissionParams?.policies || []
  const calls = policies.filter((x) => x.policyParams?.type === 'call').flatMap((x) => x.policyParams.permissions || [])
  const time = policies.find((x) => x.policyParams?.type === 'timestamp')?.policyParams
  const other = policies.filter((x) => !['call', 'timestamp'].includes(x.policyParams?.type))
  return { calls, until: Number(time?.validUntil || 0), other: other.length, account: p.accountParams?.accountAddress }
}

export function explorer(db, { rpc, chainId, passport, trips: tripsAt = null, relayerKey, secret, perDay = 3, perTick = 6, scouts, claimed = () => null, journey = null }) {
  db.run('CREATE TABLE IF NOT EXISTS permits (user_id INTEGER PRIMARY KEY, permission TEXT NOT NULL, until INTEGER NOT NULL, at INTEGER NOT NULL)')
  db.run(`CREATE TABLE IF NOT EXISTS trips (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id  INTEGER NOT NULL,
    scout_id INTEGER NOT NULL,
    token    TEXT NOT NULL,
    at       INTEGER NOT NULL,
    tx       TEXT,
    visitor  INTEGER,
    ok       INTEGER NOT NULL,
    error    TEXT
  )`)
  db.run('CREATE UNIQUE INDEX IF NOT EXISTS trips_once ON trips (user_id, token) WHERE ok = 1')
  for (const col of ['souvenir TEXT', 'acted INTEGER']) try { db.run(`ALTER TABLE trips ADD COLUMN ${col}`) } catch {}
  const on = !!(rpc && passport && relayerKey && secret)
  const client = on ? clientFor(rpc, chainId) : null
  const relayer = on ? createWalletClient({ chain: chain(rpc, chainId), transport: http(rpc), account: privateKeyToAccount(relayerKey) }) : null

  /** Qali's trip key for one person. The same person always gets the same key; nobody can work it out without the secret. */
  const tripKey = (userId) => '0x' + createHmac('sha256', secret || '').update(`qali-trip:${chainId}:${userId}`).digest('hex')
  const tripAddress = (userId) => privateKeyToAccount(tripKey(userId)).address

  /** What the browser needs to build the permission the owner approves. */
  const plan = (userId) => ({ chainId, passport, trips: tripsAt, tripKey: tripAddress(userId), until: now() + 7 * DAY })

  /** Keep a permission the owner approved, after checking it is for their Qali and allows nothing but stamping. */
  async function permit(userId, wanderer, serialized) {
    if (!on) throw new Error('Exploring is not switched on yet.')
    let p
    try { p = readPermission(serialized) } catch { throw new Error('That approval could not be read.') }
    if (!p.account || getAddress(p.account) !== getAddress(wanderer)) throw new Error('That approval is for a different Qali.')
    const allowed = (c) => BigInt(c.valueLimit || 0) === 0n && ((getAddress(c.target) === getAddress(passport) && c.functionName === 'stamp') || (tripsAt && getAddress(c.target) === getAddress(tripsAt) && c.functionName === 'bring'))
    if (p.other || !p.calls.some((c) => c.functionName === 'stamp') || p.calls.some((c) => !allowed(c))) throw new Error('That approval allows more than stamping the Passport.')
    if (p.until < now() + 3600 || p.until > now() + MAX_DAYS * DAY) throw new Error('That approval has the wrong end date.')
    const acct = await onTrip(client, serialized, tripKey(userId))
    if (getAddress(acct.address) !== getAddress(wanderer)) throw new Error('That approval is for a different Qali.')
    db.run('INSERT INTO permits (user_id, permission, until, at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET permission = excluded.permission, until = excluded.until, at = excluded.at', userId, serialized, p.until, now())
    return { until: p.until }
  }

  const active = (userId) => db.get('SELECT * FROM permits WHERE user_id = ? AND until > ?', userId, now() + 120)
  const stop = (userId) => db.run('DELETE FROM permits WHERE user_id = ?', userId)

  /** One visit: Qali stamps the place from its own account. Returns the trip row. Only places that passed get here. */
  async function visit(userId, s) {
    if (!on) throw new Error('Exploring is not switched on yet.')
    if (!s?.go) throw new Error('Qali only goes into places that passed every check.')
    const had = db.get('SELECT * FROM trips WHERE user_id = ? AND token = ? COLLATE NOCASE AND ok = 1', userId, s.token)
    if (had) return had
    const pm = active(userId)
    if (!pm) throw new Error('Let your Qali explore first.')
    let row
    try {
      const qali = await onTrip(client, pm.permission, tripKey(userId))
      // A claimed place also gives something: the souvenir, and the builder's one action. Both in the same visit.
      const place = tripsAt ? claimed(s.token) : null
      const bring = !!(place?.live && readPermission(pm.permission).calls.some((c) => c.functionName === 'bring'))
      const calls = [{ to: passport, value: 0n, data: encodeFunctionData({ abi: PASSPORT_ABI, functionName: 'stamp', args: [getAddress(s.token)] }) }]
      if (bring) calls.push({ to: tripsAt, value: 0n, data: encodeFunctionData({ abi: TRIPS_ABI, functionName: 'bring', args: [getAddress(s.token)] }) })
      const r = await go(client, relayer, qali, calls, { gas: bring ? 700_000n : 200_000n })
      let visitor = null, souvenir = null, action = null
      if (r.ok) {
        const rc = await client.getTransactionReceipt({ hash: r.hash })
        for (const l of rc.logs) {
          if (l.address.toLowerCase() !== passport.toLowerCase()) continue
          try { const e = decodeEventLog({ abi: PASSPORT_ABI, data: l.data, topics: l.topics }); if (e.eventName === 'Stamped') visitor = Number(e.args.visitor) } catch {}
        }
        for (const l of bring ? rc.logs : []) {
          if (l.address.toLowerCase() !== tripsAt.toLowerCase()) continue
          try { const e = decodeEventLog({ abi: TRIPS_ABI, data: l.data, topics: l.topics }); if (e.eventName === 'Brought') { souvenir = e.args.souvenir ? place.souvenir : null; action = e.args.action ? 1 : 0 } } catch {}
        }
      }
      row = db.get('INSERT INTO trips (user_id, scout_id, token, at, tx, visitor, ok, error, souvenir, acted) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING *', userId, s.id, s.token, now(), r.hash, visitor, r.ok && visitor ? 1 : 0, r.ok ? null : 'The stamp did not go through.', souvenir, action)
    } catch (e) {
      console.log('visit failed', userId, s.token, String(e.shortMessage || e.message).split('\n')[0], e.details || '')
      row = db.get('INSERT INTO trips (user_id, scout_id, token, at, tx, visitor, ok, error) VALUES (?,?,?,?,?,?,?,?) RETURNING *', userId, s.id, s.token, now(), null, null, 0, String(e.shortMessage || e.message).split('\n')[0].slice(0, 200))
    }
    return row
  }

  /** Places one Qali may still go into today: three a day, four on a streak of seven days or more. */
  const left = (u) => (journey ? journey.perDay(u, perDay) : perDay) - db.get('SELECT COUNT(*) AS n FROM trips WHERE user_id = ? AND at > ?', u, now() - DAY).n

  /** One run of the loop: every exploring Qali goes into its trips for the day, only places that passed every check. */
  async function tick() {
    if (!on) return { visits: 0 }
    let n = 0
    const people = db.all('SELECT user_id FROM permits WHERE until > ? ORDER BY at ASC', now() + 120)
    for (const { user_id: u } of people) {
      if (n >= perTick) break
      if (left(u) <= 0) continue
      // The place the person picked goes first.
      const mine = journey?.picked(u)
      const chosen = mine && db.get(`SELECT s.id FROM scouts s WHERE s.go = 1 AND s.kind = 'first' AND s.token = ? COLLATE NOCASE
        AND s.token NOT IN (SELECT token FROM trips WHERE user_id = ? AND ok = 1) ORDER BY s.at DESC LIMIT 1`, mine, u)
      if (mine) journey.unpick(u)
      // Otherwise the places that passed in the last two days, painted ones first, then in the order the owner's taste picks.
      const open = db.all(`SELECT s.id FROM scouts s WHERE s.go = 1 AND s.kind = 'first' AND s.src IS NULL AND s.at > ?
        AND s.token NOT IN (SELECT token FROM trips WHERE user_id = ?)
        ORDER BY (SELECT COUNT(*) FROM art a WHERE a.scout_id = s.id) DESC, s.at DESC LIMIT 20`, now() - 2 * DAY, u).map((r) => scouts.get(r.id))
      // Every fourth trip Qali tries something new instead, so taste never shuts out a kind of place for good.
      const fresh = db.get('SELECT COUNT(*) AS n FROM trips WHERE user_id = ? AND ok = 1', u).n % 4 === 3
      const next = chosen ? scouts.get(chosen.id) : (journey && !fresh ? journey.order(u, open) : open)[0]
      if (!next) continue
      await visit(u, next)
      n++
    }
    return { visits: n }
  }

  /** A person's trips, newest first, each with its postcard. */
  const trips = (userId, n = 40) => db.all('SELECT * FROM trips WHERE user_id = ? AND ok = 1 ORDER BY at DESC LIMIT ?', userId, n).map((t) => ({ ...t, s: scouts.get(t.scout_id) }))
  const tripOf = (userId, token) => db.get('SELECT * FROM trips WHERE user_id = ? AND token = ? COLLATE NOCASE AND ok = 1', userId, token)

  return { on, plan, permit, active, stop, visit, tick, trips, tripOf, tripAddress, left }
}
