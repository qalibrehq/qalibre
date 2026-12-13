// Browser notifications (Web Push). Anyone can follow a receipt, a caller or a token without an account:
// the browser gives us a push address, and we send to it when something happens. The VAPID keys that sign
// those messages are made on first start and kept in the database, so there is nothing extra to configure.
import webpush from 'web-push'

export function pusher(db, baseUrl) {
  let pub = db.meta('vapid_pub'), priv = db.meta('vapid_priv')
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys()
    ;[pub, priv] = [k.publicKey, k.privateKey]
    db.meta('vapid_pub', pub); db.meta('vapid_priv', priv)
  }
  webpush.setVapidDetails(baseUrl.startsWith('https:') ? baseUrl : 'https://qalibre.app', pub, priv)

  const norm = (kind, ref) => [kind, kind === 'caller' ? ref.toLowerCase().replace(/^@?/, '@') : kind === 'token' ? ref.toLowerCase() : String(ref)]

  /** Stores a browser's push address so the account it belongs to can be notified. */
  function register(sub) {
    if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) throw new Error('bad subscription')
    db.run('INSERT INTO subs (endpoint, p256dh, auth, created) VALUES (?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth', sub.endpoint, sub.keys.p256dh, sub.keys.auth, Math.floor(Date.now() / 1000))
  }

  /** Start or stop following. `sub` is the browser's PushSubscription as JSON. */
  function follow(sub, kind, ref, on) {
    if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) throw new Error('bad subscription')
    if (!['r', 'caller', 'token'].includes(kind)) throw new Error('bad kind')
    const [k, r] = norm(kind, String(ref).slice(0, 64))
    db.run('INSERT INTO subs (endpoint, p256dh, auth, created) VALUES (?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth', sub.endpoint, sub.keys.p256dh, sub.keys.auth, Math.floor(Date.now() / 1000))
    if (on) {
      // A browser follows at most 200 things, so one visitor can't fill the table.
      if (db.get('SELECT count(*) n FROM follows WHERE endpoint = ?', sub.endpoint).n >= 200) throw new Error('too many follows')
      db.run('INSERT OR IGNORE INTO follows (endpoint, kind, ref) VALUES (?,?,?)', sub.endpoint, k, r)
    } else db.run('DELETE FROM follows WHERE endpoint = ? AND kind = ? AND ref = ?', sub.endpoint, k, r)
  }

  /** Sends one message to everyone following any of the targets, once per browser. */
  async function notify(targets, msg) {
    const pairs = targets.filter(([, ref]) => ref).map(([kind, ref]) => norm(kind, String(ref)))
    if (!pairs.length) return 0
    const rows = db.all(
      `SELECT DISTINCT s.endpoint, s.p256dh, s.auth FROM follows f JOIN subs s ON s.endpoint = f.endpoint WHERE ${pairs.map(() => '(f.kind = ? AND f.ref = ?)').join(' OR ')}`,
      ...pairs.flat(),
    )
    let sent = 0
    for (const r of rows) {
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify(msg), { TTL: 6 * 3600, urgency: 'high' })
        sent++
      } catch (e) {
        // The browser unsubscribed or the address expired: forget it.
        if (e.statusCode === 404 || e.statusCode === 410) { db.run('DELETE FROM follows WHERE endpoint = ?', r.endpoint); db.run('DELETE FROM subs WHERE endpoint = ?', r.endpoint) }
        else console.log('push failed', e.statusCode || e.message)
      }
    }
    return sent
  }

  return { key: pub, register, follow, notify }
}
