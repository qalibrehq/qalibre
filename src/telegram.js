// Telegram Bot API over long polling: one server, no webhook, nothing public to secure.

const api = (method, body, timeout = 15000) =>
  fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(timeout),
  })
    .then((r) => r.json())
    .catch((e) => ({ ok: false, description: e.message }))

export async function tg(method, body) {
  const j = await api(method, body)
  if (!j.ok) console.log('telegram', method, j.description)
  return j
}

/** Telegram only accepts public https links on buttons, so buttons are left off in local runs. */
export const buttons = (rows) => {
  const ok = rows.map((r) => r.filter((b) => /^https:\/\/(?!127\.|localhost)/.test(b.url))).filter((r) => r.length)
  return ok.length ? { inline_keyboard: ok } : undefined
}

export const send = (chat_id, text, replyTo, markup) =>
  tg('sendMessage', {
    chat_id,
    text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {}),
    ...(markup ? { reply_markup: markup } : {}),
  })

/** A picture with an HTML caption (at most 1024 characters), as a reply. */
export async function sendPhoto(chat_id, png, caption, replyTo, markup) {
  const form = new FormData()
  form.set('chat_id', String(chat_id))
  form.set('caption', caption)
  form.set('parse_mode', 'HTML')
  if (replyTo) form.set('reply_parameters', JSON.stringify({ message_id: replyTo, allow_sending_without_reply: true }))
  if (markup) form.set('reply_markup', JSON.stringify(markup))
  form.set('photo', new Blob([png], { type: 'image/png' }), 'receipt.png')
  const j = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendPhoto`, { method: 'POST', body: form, signal: AbortSignal.timeout(20000) })
    .then((r) => r.json())
    .catch((e) => ({ ok: false, description: e.message }))
  if (!j.ok) console.log('telegram sendPhoto', j.description)
  return j
}

/** Calls onUpdate for every incoming message, forever. */
export async function poll(onUpdate) {
  await tg('deleteWebhook', {})
  let offset = 0
  for (;;) {
    const r = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'my_chat_member'] }, 40000)
    if (!r.ok) { await new Promise((res) => setTimeout(res, 3000)); continue }
    for (const u of r.result) {
      offset = u.update_id + 1
      await onUpdate(u).catch((e) => console.log('update failed', e.stack))
    }
  }
}

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
