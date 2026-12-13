# Qalibre

Every call gets a receipt. Reply `/remember` to a call about a Robinhood Chain token, and Qalibre comes back to the same message with what the chain recorded, block number included.

## How it works

- **Index.** A rolling week of every Uniswap v4 pool on Robinhood Chain (about 15,000 a week), every Pons launch since the first one, and names for all of them. A cold start takes a few minutes.
- **Any older token, on demand.** Put a contract address in the call and Qalibre searches the whole chain for that token's pools in seconds. It prices from the deepest pool paired with ETH, then USDG, so fake pools with no liquidity are ignored.
- **Lock.** On `/remember`, Qalibre reads the call (plain rules first, an AI classifier only when the rules can't tell), and snapshots the token at the current block: supply, the creator's balance, the dead address, pool price and liquidity. The public RPC keeps no history, so everything the receipt needs is captured at lock time.
- **Live alarms.** Every 20 seconds each open call is checked. If the dev wallet moves out 1% of supply or more, more than half the pool's liquidity is pulled, or the price halves, Qalibre says so in the thread right away. A target that is hit, a burn that happens or a "dev won't sell" that breaks is settled early.
- **Come back.** Otherwise, when the call is due (24 hours by default, or "in 3 days", "by Friday"), it judges the claim from the two snapshots and replies to the original message. Every receipt has a page at `/r/<id>`.
- **Copies.** If an earlier token uses the same ticker, the receipt links it. A ticker shared by several tokens is never guessed.

Verdicts: `HELD UP`, `DIDN'T HOLD`, or `ON RECORD` when the claim can't be checked (for example "dev won't sell" when the creator held nothing).

## Run it

```
npm install
cp .env.example .env        # add TELEGRAM_BOT_TOKEN from @BotFather
npm start                   # http://127.0.0.1:8787, bot, indexer and watcher in one process
npm test
```

Without a bot token the pages, indexer and watcher still run.

## Deploy

One Node process with a SQLite file. In production set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` so the file is a replica of a Turso database and survives restarts, `BASE_URL` to the public site, and `PUBLIC_URL` on hosts that sleep when idle. `CF_ACCOUNT_ID` and `CF_AI_TOKEN` turn on the AI classifier (Cloudflare Workers AI).

## Files

- `src/index.js` web server, bot, loops
- `src/engine.js` index, lock, live alarms, comebacks
- `src/chain.js` JSON-RPC reads: pools, launches, names, balances, pool state
- `src/alarms.js` when to speak up before the deadline
- `src/claims.js` token, kind of promise, when to come back
- `src/verdict.js` facts and verdicts from two snapshots
- `src/pages.js` home, receipt page, The Roll
- `src/db.js` SQLite / Turso storage

## License

MIT
