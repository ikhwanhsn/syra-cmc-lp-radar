<p align="center"><img src="docs/brand/tidewatch-logo.svg" alt="Tidewatch" width="300"></p>

# Tidewatch, by Syra

[![CI](https://github.com/ikhwanhsn/syra-cmc-lp-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/ikhwanhsn/syra-cmc-lp-radar/actions/workflows/ci.yml)

Read the tide before you LP. Tidewatch screens Meteora DLMM pools with the CoinMarketCap API: it keeps frenzies, risky tokens and LP exits out of the way, ranks pools that ran, cooled off and still trade, and shows the CMC call behind every number. It was called LP Radar during the first days of the hackathon; the repo keeps that name.

## What it found (7 Dec 2026, 11:01 UTC)

From one live scan, saved with every receipt in [docs/evidence/snapshot-2026-12-07T11-01-06Z](docs/evidence/snapshot-2026-12-07T11-01-06Z/SUMMARY.md):

- CoinMarketCap listed **200** Meteora DLMM pools. Tidewatch kept **38** out of the ranking before anyone deposits: 21 with data that cannot be right (zero liquidity with volume, or turnover above 200x), 15 that failed the safety gate, 2 in a frenzy.
- **40** were checked in depth. 17 of them were kept out, 23 are WATCH and **none** passed every cooled-runner rule. CLAUDIA/wSOL, the only cooled runner earlier that day, now fails two rules: it is 31% below its 14-day high (the rule wants 35% to 70%), and LPs pulled a net $165,255 in 24h, 54.5% of the liquidity of its 4 sibling pools. It has 12 repeat LPs, which used to be enough; the new outflow guard no longer lets them excuse that.
- The safety gate is strict on purpose. Its largest catch was cbBTC/USDC ($1.48M liquidity), flagged by CMC's security data for a freeze authority. That is how cbBTC works, so read RISK_BLOCK as "check this yourself", not "scam".

**Tested, not proven yet:** Inconclusive: a 14-day replay of 60 tokens is too small to compare the classes (median next-24h drawdown: frenzy-like 29.5%, 10 samples, 9 tokens; cooled-like 16.3%, 16 samples, 3 tokens; we require 10 samples and 5 tokens each). Next-24h volume was 1.03x the prior day after frenzy-like moments and 0.86x after cooled-like ones (medians, same small samples). ([method and caveats](docs/findings.md))

Created by [Syra](https://syraa.fun), Machine Money for Agents. Tidewatch is a Syra product.

It never places trades and never signs transactions. No LLM is in the decision path.

## Try it

- Demo video (2 min 35 s): https://youtu.be/YVd37cIOP1c
- Live: https://radar.syraa.fun (judges: https://radar.syraa.fun/judge, a 60-second tour)

Offline, no key, on recorded CMC responses:

```bash
pnpm i && pnpm demo
```

Open http://localhost:8787. Needs Node 22+ and pnpm 10. Every screen says RECORDED.

Live without a key (CMC keyless access, slower and smaller):

```bash
pnpm dev
```

With a key, copy `.env.example` to `.env` and set `CMC_PRO_API_KEY`. A Startup key turns on the WebSocket feed, holder trends, trending and new-token tags, and time windows on LP events and candles. A Basic key polls instead. The CLI works too: `pnpm cli scan`, `pnpm cli pool <address>`, `pnpm cli watch <address>`.

## What is new for this hackathon

Everything in this repo was built from 3 to 9 December 2026 for CMC API Hackathon Round 2, track Markets and Trading Tools.

Build record. Commits are few and large because each is one working session, tested before it was pushed:

| Date (UTC+7) | What landed                                                                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 Dec        | First working version: CMC client with receipts, rules, scoring, WebSocket live layer, MCP, recorded demo, offline tests. Render deploy on radar.syraa.fun, Syra look, speed pass (ETag/304, per-minute limiter)    |
| 5 Dec        | Judge tour, kept-out summary, roadmap. Rebrand to Tidewatch with its own logo and a landing page                                                                                                                    |
| 7 Dec        | 24h LP outflow guard, dated headline, honest thesis status, `/api/version`, `/api/findings`, a saved MCP session. Fallback for the hackathon key going back to Basic after close. Scan snapshot and keep-alive ping |

Disclosure: [Syra](https://syraa.fun) ("Machine Money for Agents", API at https://api.syraa.fun) is a pre-existing project by the same author. It already had one private route (`/arbitrage`) that uses a CoinMarketCap-style top-assets list. This repo does not reuse it. The rule thresholds come from earlier Syra research, named in `src/core/rules.ts`.

## Screens

| Radar                                    | Pool detail                                |
| ---------------------------------------- | ------------------------------------------ |
| ![Radar](docs/screenshots/radar.jpg)     | ![Pool](docs/screenshots/pool.jpg)         |
| **Receipt behind a number**              | **Rule checks and score**                  |
| ![Receipt](docs/screenshots/receipt.jpg) | ![Rules](docs/screenshots/pool-rules.jpg)  |
| **Live feed (recorded replay)**          | **Evidence**                               |
| ![Live](docs/screenshots/live.jpg)       | ![Evidence](docs/screenshots/evidence.jpg) |

## CMC endpoints used

| Endpoint                              | Method | Plan            | Used for                                                 | Where                                                                                         | Run live here                     |
| ------------------------------------- | ------ | --------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------- |
| `/v1/dex/platform/list`               | GET    | Basic + keyless | Platform ids (evidence run only)                         | `getPlatforms` in `scripts/capture-evidence.ts`                                               | yes                               |
| `/v4/dex/spot-pairs/latest`           | GET    | Basic + keyless | Pool universe                                            | `getSpotPairs` in `src/core/universe.ts`                                                      | yes                               |
| `/v4/dex/pairs/quotes/latest`         | GET    | Basic + keyless | Refresh one pool                                         | `getPairQuote` in `scripts/capture-evidence.ts`, `src/core/universe.ts`, `src/live/poller.ts` | yes                               |
| `/v1/dex/token/pools`                 | GET    | Basic + keyless | Pool age, sibling pools                                  | `getTokenPools` in `scripts/replay.ts`, `src/core/enrich.ts`                                  | yes                               |
| `/v1/k-line/candles`                  | GET    | Basic + keyless | Hourly volatility, drawdown, replay                      | `getCandles` in `scripts/replay.ts`, `src/core/enrich.ts`                                     | yes                               |
| `/v1/dex/liquidity-change/list`       | GET    | Basic + keyless | LP adds and removes per maker                            | `getLiquidityChanges` in `scripts/replay.ts`, `src/core/enrich.ts`, `src/live/poller.ts`      | yes                               |
| `/v1/dex/security/detail`             | GET    | Basic + keyless | Safety gate                                              | `getSecurity` in `src/core/enrich.ts`                                                         | yes                               |
| `/v1/dex/token`                       | GET    | Basic + keyless | Token metadata, buy and sell windows (evidence run only) | `getToken` in `scripts/capture-evidence.ts`                                                   | yes                               |
| `/v1/dex/holders/count`               | GET    | Basic + keyless | Holder count                                             | `getHolders` in `src/core/enrich.ts`                                                          | yes                               |
| `/v1/dex/holders/trend/list`          | GET    | Startup         | Holder trend                                             | `getHolderTrend` in `src/core/enrich.ts`                                                      | yes                               |
| `/v1/dex/tokens/trending/list`        | POST   | Startup         | Frenzy tag                                               | `getTrending` in `src/core/enrich.ts`                                                         | yes                               |
| `/v1/dex/new/list`                    | POST   | Startup         | Too-new tag                                              | `getNewTokens` in `src/core/enrich.ts`                                                        | yes                               |
| `/v1/dex/meme/list`                   | POST   | Startup         | Meme context tag                                         | `getMemes` in `src/core/enrich.ts`                                                            | no, HTTP 403 (see feedback)       |
| `/v1/dex/gainer-loser/list`           | POST   | Startup         | Gainer context tag                                       | `getGainers` in `src/core/enrich.ts`                                                          | yes                               |
| `/v1/dex/token/price/batch`           | POST   | Startup         | Batch prices (evidence run only)                         | `getBatchPrices` in `scripts/capture-evidence.ts`                                             | yes                               |
| `/v3/fear-and-greed/latest`           | GET    | Basic + keyless | Market regime                                            | `getFearGreed` in `src/core/regime.ts`                                                        | yes                               |
| `/v1/global-metrics/quotes/latest`    | GET    | Basic + keyless | Market regime                                            | `getGlobalMetrics` in `src/core/regime.ts`                                                    | yes                               |
| `/v1/altcoin-season-index/latest`     | GET    | Basic + keyless | Market regime                                            | `getAltSeason` in `src/core/regime.ts`                                                        | yes                               |
| `/v3/cryptocurrency/quotes/latest`    | GET    | Basic + keyless | Native coin context                                      | `getNativeQuote` in `src/core/regime.ts`                                                      | yes                               |
| `/v5/cryptocurrency/ohlcv/historical` | GET    | Startup         | Native coin 30-day trend                                 | `getNativeOhlcv` in `src/core/regime.ts`                                                      | yes                               |
| `/v1/key/info`                        | GET    | Basic           | Rate limit of the key                                    | `getKeyInfo` in `src/core/radar.ts`                                                           | yes                               |
| `onchain@liquidity_event`             | WS     | Startup         | Live LP adds, removes, migrations                        | `CmcStream` in `src/cmc/ws.ts`, `LiveLayer` in `src/live/ws.ts`                               | yes                               |
| `onchain@pool_metric`                 | WS     | Startup         | Live pool volume windows                                 | `CmcStream` in `src/cmc/ws.ts`, `LiveLayer` in `src/live/ws.ts`                               | yes                               |
| `onchain@kline`                       | WS     | Startup         | Price for band-break alerts                              | `CmcStream` in `src/cmc/ws.ts`, `LiveLayer` in `src/live/ws.ts`                               | no, not subscribed in the capture |

"Run live here" means a saved response or frame is in this repo. The kline channel is written from the docs and tested on constructed frames only.

## Evidence of real API calls

- [Startup key run](docs/evidence/2026-12-03T04-33-03Z/SUMMARY.md): 383 saved calls, 2026-12-03. The demo uses this one.
- [Keyless run](docs/evidence/2026-12-03T03-44-36Z/SUMMARY.md): 149 saved calls, same day.
- [One raw response](docs/evidence/2026-12-03T04-33-03Z/calls/003-v4-dex-spot-pairs-latest.json) (the pool universe).
- [Live scan snapshot](docs/evidence/snapshot-2026-12-07T11-01-06Z/SUMMARY.md): one full scan from radar.syraa.fun with 328 receipts, 2026-12-07.
- [MCP session](docs/evidence/mcp-session-2026-12-07.md): initialize, tools/list, a scan and the market regime against the live server.
- [WebSocket transcript](docs/evidence/2026-12-03T04-33-03Z/ws-transcript.jsonl): the first 200 frames (39 subscription acks, 156 data frames, 5 pongs).
- Client code: [src/cmc/client.ts](src/cmc/client.ts).

Every API response carries `receipts[]`: endpoint, params, status, credits, time, SHA-256 of the body. The key is never in a receipt.

## How the rules work

First match wins. All thresholds are in [src/core/rules.ts](src/core/rules.ts) and at `/api/method`.

| Class         | Rule                                                                                                                                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DATA_SUSPECT  | Zero liquidity with volume, or turnover above 200x                                                                                                                                                               |
| RISK_BLOCK    | Security level not safe-like, a high-risk hit, or one remove above 30% of liquidity in 24h                                                                                                                       |
| FRENZY        | Under 24h old, turnover above 20x, up more than 100% in 24h, or tagged new/trending under 48h old                                                                                                                |
| TOO_THIN      | Turnover below 1x and hourly volatility below 2%                                                                                                                                                                 |
| COOLED_RUNNER | Age 48h to 21 days, turnover 1.5x to 8x, hourly volatility at most 15%, 35% to 70% below the 14-day high, and either 3+ repeat LPs or LP net flow not negative, with 24h LP net outflow at most 25% of liquidity |
| WATCH         | Everything else, including missing inputs                                                                                                                                                                        |

Source: Syra research on 8,441 Meteora DLMM positions of 50 wallets (30 Nov 2026). It covers 12 tokens and is survivor-biased. These are heuristics, not proven edges. Repeat LPs are wallets that added to three or more tokens in 72 hours; that shows activity, not skill.

Limits that matter:

- CMC has no DLMM fee tier or bin step. Turnover (24h volume / liquidity) stands in for fee/TVL.
- CMC liquidity events have no pool address, so LP flow is per token, quote and DEX.
- Volatility and drawdown use token candles, because DLMM pool candles came back empty.
- The volume heat alert has no live data yet: all 74 `pool_metric` frames we recorded had zero USD volume.
- The shortlist is not a plain top-by-turnover list: 75% goes to pools inside the cooled band, biggest movers first. Pure turnover would spend it on frenzies.
- A missing holder trend scores 0, so keyless scores top out at 90.

## Architecture

```mermaid
flowchart LR
  CMC[CMC REST and WebSocket] --> Client[client: cache, limiter, budget, receipts]
  Rec[Recorded responses] --> Client
  Client --> Core[core: universe, enrich, rules, score, plan]
  Client --> Live[live: stream or poll, alerts]
  Core --> Views[views with receipts]
  Live --> Views
  Views --> REST[REST, SSE]
  Views --> MCP[MCP stdio and HTTP]
  REST --> Web[Web UI]
```

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Credits and budget

- Startup scan of 40 pools, measured: 367 calls, `credit_count` 464. LP event paging is the largest part.
- Keyless scan of 24 pools, measured: 171 calls counting 429 retries, `credit_count` 192, not billed.
- Candles cost up to 4 credits per call. Most other calls cost 1.
- Caps: `CMC_DAILY_CREDIT_CAP` (REST) and `CMC_WS_DAILY_CREDIT_CAP`. Near the cap, optional data is dropped first and the UI says so.

## What the CMC API made possible, and where it got in the way

One provider gave pools, LP events with wallet addresses, token security, holders, candles and market context, and most of it works without a key. The LP event feed is what makes repeat LPs and exit alerts possible.

What got in the way: no pool address on LP events, ignored filters on spot pairs, empty pool candles, bad candle wicks, and four naming styles for address and platform. Each has a saved response and a repro command in [docs/API_FEEDBACK.md](docs/API_FEEDBACK.md).

## MCP

Seven read-only tools: `lp_radar_scan`, `lp_pool_report`, `lp_repeat_lps`, `lp_market_regime`, `lp_plan`, `lp_watch`, `lp_receipts`. A real session against the live server is saved in [docs/evidence/mcp-session-2026-12-07.md](docs/evidence/mcp-session-2026-12-07.md).

Over HTTP, no key needed:

```bash
claude mcp add --transport http tidewatch https://radar.syraa.fun/mcp
```

Or over stdio:

```bash
claude mcp add tidewatch -- pnpm --dir /path/to/syra-cmc-lp-radar -s mcp
```

Claude Desktop and Cursor (`mcpServers` in their config file):

```json
{
  "mcpServers": {
    "tidewatch": { "command": "pnpm", "args": ["--dir", "/path/to/syra-cmc-lp-radar", "-s", "mcp"] },
    "syra": { "command": "npx", "args": ["-y", "@syra-ai/mcp-server"] }
  }
}
```

The second entry is optional. It is Syra's public MCP server. Some of its tools, such as `/meteora/wallet-analyze`, are paid from your own x402 wallet, so check the price before you call one.

Also: `/openapi.json` and `/llms.txt`.

## Optional Syra modules

All are off by default.

| Module                  | Turn on                                | Safety                                                                                                                                                                  |
| ----------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Syra LP preview         | `SYRA_LP_MCP_TOKEN`                    | Allowlist of `lpbot-status`, `lpbot-hot`, `lpbot-preview-open`. No open, close, confirm, swap, withdraw or cashout call exists. Disabled when `PUBLIC_BASE_URL` is set. |
| Meteora pool info       | `ENABLE_METEORA_ENRICH=true`           | Public data, labelled non-CMC, never part of the score.                                                                                                                 |
| CMC pay-per-call (x402) | `CMC_X402_ENABLED=true` and a Base key | Local stdio MCP only. Capped at $0.01 per call and $0.20 per day by default. **Spends real USDC**, so use a small wallet. Not exercised with real money in this repo.   |

## Tests

```bash
pnpm lint && pnpm typecheck && pnpm coverage && pnpm check:secrets
```

305 tests run offline; real network calls are blocked. Line coverage is enforced at 85% or more on `src/core` and `src/cmc`. To block secrets before each commit:

```bash
git config core.hooksPath scripts/hooks
```

On a public deployment the watchlist is shared by all visitors. Credit caps and per-client limits bound the cost.

## Roadmap

Read-only for good: no trades, no keys, no signing. Next 30 days: a forward scoreboard that proves or drops the cooled-runner thesis, Telegram alerts, per-visitor watchlists and the API feedback filed with CMC. With the API grant: more DEXes and one EVM chain, always-on hosting and a paid x402 endpoint. After that: a pre-trade check for Syra's LP bot and a fee-aware backtest. Details in [docs/ROADMAP.md](docs/ROADMAP.md).

## License

MIT. Not financial advice.

The MIT license covers the code. The Syra and Tidewatch names and logos are not covered. The interface uses Commit Mono (OFL, bundled) and General Sans (loaded from Fontshare, with a system font fallback).
