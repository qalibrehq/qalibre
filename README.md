# Qalibre

Every call gets a receipt. Paste a call about a Robinhood Chain token from X, and Qalibre checks it against the chain from the block the post went out, then prints what actually happened, block numbers included.

## How it works

- **Read the post.** Qalibre reads a public X post through X's oEmbed endpoint (the one websites use to embed posts), so no paid API is needed. The time comes from the post's ID: X IDs carry the millisecond they were created.
- **Lock it in the past.** It finds the last block at or before that time, then rebuilds the token's state at that block. The public RPC keeps state for only the last few thousand blocks but keeps every log, so balances are today's minus every transfer since, and the price is the one the pool's last swap left behind. Rebuilt state matches the node's own answer exactly wherever both exist.
- **Old calls settle at once.** When a call's window (24 hours by default, or "in 3 days", "by Friday") has already closed, Qalibre rebuilds the state at the closing block too and prints the verdict straight away. Newer calls are watched live.
- **Watched live.** Every 20 seconds each open call is checked. A target that is hit, a burn that happens or a "dev won't sell" that breaks is settled early. In Telegram, a dev wallet moving out 1% of supply or more, more than half the pool's liquidity pulled, or the price halving is also posted in the thread as it happens.
- **Reply on X.** Every receipt has a page at `/r/<id>` and a picture at `/r/<id>.png`. One button opens a reply under the original post, from the visitor's own account.
- **Pages for everyone.** Every X handle (`/@handle`), token (`/t/<address>`) and creator wallet (`/c/<address>`) has a page with its full record.
- **Index.** A rolling week of every Uniswap v4 pool on Robinhood Chain, every Pons launch, and names for all of them. Any older token is found on demand by its contract address. Prices come from the deepest pool paired with ETH, then USDG.
- **Copies.** If an earlier token uses the same ticker, the receipt says so. A ticker shared by several tokens is never guessed: the visitor picks, deepest pool first.
- **Every language.** Receipt pictures fetch just the characters they need from Google Fonts when a post is written in Chinese, Japanese, Korean, Thai, Arabic, Hebrew or Hindi.
- **Accounts.** Checking a call needs no account. Signing in, with a wallet signature (free, nothing moves) or with X, gives a feed of followed callers and tokens, saved receipts and browser notifications on every device linked to the account. Callers prove a handle is theirs by posting a short code; their page then shows it as verified.
- **Tag it on X.** Reply under any call and tag the bot account: it replies with the receipt, then comes back to the same thread with the verdict. It only answers people who tag it, never posts a link (X bills those many times higher), and stops at a daily reply cap.
- **Open API.** `/api/v1/token/{address}`, `/api/v1/caller/{handle}` and `/api/v1/receipt/{id}` return the same facts as JSON for apps and agents. See `/developers`.
- **Telegram, optionally.** With a bot token set, replying `/remember` under a call in a Telegram group works too.

Verdicts: `HELD UP`, `DIDN'T HOLD`, or `ON RECORD` when the claim can't be checked (for example "dev won't sell" when the creator held nothing).

## Run it

```
npm install
npm start                   # http://127.0.0.1:8787: site, indexer and watcher in one process
npm test
```

`TELEGRAM_BOT_TOKEN` in `.env` turns on the Telegram bot.

## Deploy

One Node process with a SQLite file. In production set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` so the file is a replica of a Turso database and survives restarts, `BASE_URL` to the public site, and `PUBLIC_URL` on hosts that sleep when idle. `X_CLIENT_ID` (and `X_CLIENT_SECRET` for a confidential app) turns on "Continue with X"; the callback is `<BASE_URL>/auth/x/callback`. `X_BOT_ON=1` with `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN` and `X_ACCESS_SECRET` (the bot account's keys, read and write) turns on the X reply bot; `X_DAILY_REPLIES` caps its replies a day (default 40). `CF_ACCOUNT_ID` and `CF_AI_TOKEN` turn on the AI classifier (Cloudflare Workers AI), which also reads calls written in other languages.

## Files

- `src/index.js` web server, routes, loops, optional bot
- `src/x.js` reading a public X post
- `src/accounts.js` sign-in, sessions, follows, saves, handle verification
- `src/xbot.js` the X reply bot
- `src/api.js` the public read API
- `src/engine.js` index, calls from X and Telegram, live alarms, receipts
- `src/chain.js` JSON-RPC reads, block by time, state rebuilt at past blocks
- `src/alarms.js` when to speak up before the deadline
- `src/claims.js` token, kind of promise, when to check
- `src/verdict.js` facts and verdicts from two snapshots
- `src/pages.js` every page
- `src/card.js` receipt pictures
- `src/db.js` SQLite / Turso storage

## License

MIT
