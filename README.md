# Qalibre

![Qalibre: Robinhood Chain, explored for you.](assets/brand/github-preview.png)

Your own explorer on Robinhood Chain. Each person gets their own Qali, which visits every new token, app and collection on the chain before they do. It comes home with a painted postcard and a stamp in their Passport with their visitor number, so when a place takes off, they can show they were there at the start.

A postcard is only as good as what Qali read. Every fact on it comes from the chain, and a model writes only the two sentences in Qali's voice, never a number.

## What Qali checks

Before it stamps a place, Qali reads it from the chain and turns back from anything that fails. Each check ends up on the postcard in plain words.

- **Who holds it.** Holders are rebuilt from the token's Transfer logs: the top 10 wallets' share, the builder's own share, the wallets the builder sent tokens to, and wallets that bought in the launch block. For busy tokens, Qali walks the whole history keeping only running balances, and checks the total against the token's supply. If the total doesn't match, or the history is too long to walk, it falls back to a sample: the postcard then says "at least" for the count, and gives no top-10 share unless the wallets it saw hold most of the supply (`holders.js`, `snapshot.js`).
- **Whether the builder sold.** Qali looks for a swap in the same transaction as any of the builder's outgoing transfers, on Uniswap v2, v3 and v4, for every token however busy.
- **A real sale.** Qali simulates a holder sending some tokens to a fresh wallet, and that wallet selling them into every market the token trades in (`eth_simulateV1`, nothing is sent). A token that blocks the sale, or keeps 10% or more of it, is turned back (`selltest.js`).
- **Who can pull the liquidity.** From the pool's ModifyLiquidity logs, Qali works out who controls each position in the token's main pool. If one wallet, or the builder, can pull 50% or more, or the builder has already taken back half or more of what it put in, Qali turns back (`liquidity.js`).
- **Who paid for the builder's wallet.** Qali follows the first ETH the builder's wallet ever received. A bridge is named when Qali can recognise it (Across today). When the funder is a person's wallet, Qali reads that wallet's own launch record, and turns back when it keeps launching tokens and selling them (`funding.js`).
- **The builder's record.** The builder's past launches and how many of them went bad. A launch service that has made 100 or more tokens says nothing about the person behind this one, so Qali says so instead.
- **What the code can do.** The bytecode, and the implementation behind a proxy, is checked for powers that matter to a holder: minting, pausing, blacklisting, changing fees or limits, upgrading. No source code or explorer is needed (`inspect.js`).
- **Who holds the upgrade key.** When the code can be replaced, Qali follows the key from the proxy, through any admin contract in between, to what really holds it: nobody, the builder's own wallet, another wallet, a Safe multisig (and how many of its signers must agree), or a timelock (and how long changes wait). One wallet, a group where one signer is enough, or a wait under a day turns Qali back. A real multisig or a longer timelock is a note on the postcard (`keyholder.js`).

A read that fails is never shown as a failed check. Qali says it could not read the place and to try again, or, for the sale test and the liquidity check, leaves that line off the postcard. A smart wallet (EIP-7702) counts as a person's wallet, not a contract, in every check.

## How it works

- **Discovery.** Qali watches every Pons and Moona launch and every new Uniswap v4 pool, and finds apps, collections and games from the logs new contracts write when they go live (`discover.js`). Copies of code it has already seen are not new places.
- **Visits.** `scout.js` reads a place, `gate.js` decides, and `visit.js` writes the postcard and paints the place. `share.js` draws the card X and Telegram show under a link.
- **When a server fails.** A read the public RPC keeps turning away goes through the paid one instead, within its cap. If a failed read is still the only reason Qali would turn a place back, no postcard is written: the visit is tried again later. A real red flag is always published, even when another read failed.
- **Journeys.** Qali goes back when something real happens at a place it stamped: it grows past 100 or 1,000 wallets, it is still standing a month later, or it now fails a check (`journey.js`).
- **Catches.** Anyone can paste a transaction showing that a place Qali passed went bad. Qali reads it on the chain, and if it holds up, goes back with an honest postcard (`catches.js`).
- **Builders.** The wallet that launched a token can claim its place and add a souvenir for every visiting Qali (`places.js`).
- **Stamps.** A Qali stamps its Passport from its own smart account, under a trip permission its owner grants, limited on-chain to the trip's contracts and time (`trip.js`, `explore.js`).
- **Receipts.** The original Qalibre still runs alongside: paste a call about a token from X, and it prints what the chain shows happened since the post went out (`engine.js`, `verdict.js`).

## Run it

```
npm install
npm start                   # http://127.0.0.1:8787: site, indexer and Qali in one process
npm test
```

`npm test` includes replays of real visits (`test/replay.test.js`). `tools/record.mjs` records everything Qali reads while it visits real tokens, and the replay plays each visit back offline under six conditions:
- every server working;
- the paid RPC down;
- the public RPC turning requests away;
- the holder read forced onto a sample;
- the public RPC down;
- both servers down.

Each replay must reach the same verdict as the recorded visit, or hold the postcard back. Recordings over a few MB end in `.big.json.gz` and stay out of the repo. They run separately, one at a time, with `QALI_BIG=1 npm run test:big`.

```
node --env-file-if-exists=.env tools/record.mjs name=0xTOKEN
```

## Settings

All reads work on Robinhood Chain's public RPC with no keys. In production:

- `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` keep the SQLite file as a replica of a Turso database, so it survives restarts.
- `BASE_URL` is the public site, and `PUBLIC_URL` is needed on hosts that sleep when idle.
- `RPC_URL` is an optional private RPC for everyday reads. `LOGS_RPC_URL` is for wide log searches, and defaults to the public RPC.
- `ARCHIVE_RPC_URL` is an Alchemy endpoint for Robinhood Chain. It turns on the funding trail. It also carries the sale test, the liquidity check and the holder log searches, since the public RPC turns busy servers away. Its use has a hard cap kept in the database, in Alchemy compute units: `ARCHIVE_CU_LIFETIME` (default 60,000,000) and `ARCHIVE_CU_DAILY` (default 1,500,000). Past either cap those reads go back to the public RPC, and the funding trail is skipped. The other reads stop 30,000 units before the daily cap, so the funding trail always has room.
- `CF_ACCOUNT_ID` and `CF_AI_TOKEN` turn on Cloudflare Workers AI, which writes Qali's sentences and paints the places.
- `QALI_PASSPORT`, `QALI_TRIPS` and `QALI_RELAYER_KEY` are the Passport and trip contracts and the relayer that sends stamps.
- `WANDERER_ON=0` turns Qali off and serves only receipts.
- `TELEGRAM_BOT_TOKEN` turns on the Telegram bot.
- `X_BOT_ON=1`, with the X keys, turns on the X reply bot.

## Files

- `src/index.js` web server, routes and loops
- `src/scout.js` a visit: every read, then the decision
- `src/gate.js` the checks and the reasons Qali turns back
- `src/holders.js`, `src/snapshot.js` holders, the builder's share and sales
- `src/selltest.js` the simulated sale
- `src/liquidity.js` who can pull a pool's liquidity
- `src/funding.js` who paid for the builder's wallet, and the spending cap
- `src/inspect.js` what a contract's code can do
- `tools/record.mjs`, `tools/replay-visit.mjs` record real visits and replay them under failure
- `src/keyholder.js` who holds the upgrade key
- `src/origin.js` where a place Qali never saw launch came from
- `src/discover.js` new apps, collections and games
- `src/visit.js` the postcard and the painting
- `src/journey.js`, `src/catches.js`, `src/places.js`, `src/explore.js`, `src/trip.js` return visits, catches, claims and stamps
- `src/wander-site.js`, `src/share.js` the site and its share cards
- `src/chain.js` JSON-RPC reads, pools, launches and the paid lane
- `src/engine.js`, `src/verdict.js`, `src/pages.js`, `src/card.js` receipts
- `src/db.js` SQLite / Turso storage

## License

MIT
