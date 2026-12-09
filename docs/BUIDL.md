# DoraHacks BUIDL text, ready to paste

Fill the three placeholders, then paste each block into its field. Numbers come from
[docs/evidence/snapshot-2026-12-07T11-01-06Z](evidence/snapshot-2026-12-07T11-01-06Z/SUMMARY.md) and
[docs/findings.md](findings.md). If you take a newer snapshot (`pnpm snapshot`), update the "What it found" numbers from
its SUMMARY.md. The organisers have not said whether a BUIDL can be edited after submitting, so fill everything before
you publish.

Order: create the BUIDL as a draft to get its URL → record and upload the video → post on X with both links → paste the
X post URL into the form → publish → check it shows at https://dorahacks.io/hackathon/coinmarketcap-api-202611/buidl.

## Fields

| Field                          | Value                                                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Name                           | Tidewatch                                                                                                               |
| Tagline                        | Read the tide before you LP: a Meteora DLMM pool radar on the CoinMarketCap API, with the CMC call behind every number. |
| Track                          | Markets and Trading Tools (one track only)                                                                              |
| Repo                           | https://github.com/ikhwanhsn/syra-cmc-lp-radar                                                                          |
| Demo video                     | https://youtu.be/YVd37cIOP1c                                                                                            |
| Live demo                      | https://radar.syraa.fun (judges: https://radar.syraa.fun/judge)                                                         |
| Logo                           | `docs/brand/tidewatch-mark.svg` (export to PNG if the form needs it)                                                    |
| Cover image                    | `web/public/og.png` (1200x630)                                                                                          |
| X post URL (required question) | https://x.com/Ikhwanhsn/status/2130653566851543376                                                                      |
| Team                           | Solo, by Syra. Confirm 18+ in the form.                                                                                 |

## Description (paste as markdown)

````markdown
**Before you LP a Meteora DLMM pool, Tidewatch tells you which pools to stay out of and why, with the CoinMarketCap API call behind every number.**

|                                     |                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------- |
| Live                                | https://radar.syraa.fun                                                 |
| Judge tour (no login, no key, 60 s) | https://radar.syraa.fun/judge                                           |
| Video                               | https://youtu.be/YVd37cIOP1c                                            |
| Repo                                | https://github.com/ikhwanhsn/syra-cmc-lp-radar                          |
| Offline demo                        | `pnpm i && pnpm demo` (recorded CMC responses, labelled RECORDED)       |
| For agents                          | `claude mcp add --transport http tidewatch https://radar.syraa.fun/mcp` |

## What it found (7 Dec 2026, 11:01 UTC)

From one live scan, saved with all 328 receipts in the repo (`docs/evidence/snapshot-2026-12-07T11-01-06Z`):

- CMC listed **200** Meteora DLMM pools. Tidewatch kept **38** out of the ranking: 21 with data that cannot be right, 15 that failed the safety gate, 2 in a frenzy.
- **40** were checked in depth: 17 kept out, 23 to watch, **0** passed every cooled-runner rule.
- CLAUDIA/wSOL, the only cooled runner earlier that day, dropped out: LPs pulled a net $165,255 in 24h, 54.5% of the liquidity of its 4 sibling pools. Its 12 repeat LPs no longer excuse that.

## Why an LP would use it

LPs chase the hottest pools and get caught when liquidity leaves. Tidewatch answers one question before you deposit: stay out, watch, or consider. Every pool page shows each rule it passed or failed, a band and size plan, and when to leave (band break, LP exodus, class change). It never trades, never signs, and no LLM decides anything.

## CMC endpoints used

21 REST endpoints and 3 WebSocket channels in the code, each named with its plan and the file that calls it in the README table. 20 REST endpoints and 2 channels have a saved HTTP 200 or data frame in docs/evidence; `/v1/dex/meme/list` answered HTTP 403 on our key (it only adds a context tag) and `onchain@kline` was not captured in the WebSocket transcript. Core: `/v4/dex/spot-pairs/latest` (pool universe), `/v1/dex/liquidity-change/list` (LP adds and removes per wallet), `/v1/dex/security/detail` (safety gate), `/v1/dex/token/pools` (pool age, sibling pools), `/v1/k-line/candles` (volatility, drawdown), `/v1/dex/holders/count` and `/trend/list`, `/v1/dex/tokens/trending/list` and `/new/list` (frenzy tags), `/v3/fear-and-greed/latest`, `/v1/global-metrics/quotes/latest`, `/v1/altcoin-season-index/latest` (market regime), and the WebSocket channels `onchain@liquidity_event`, `onchain@pool_metric`, `onchain@kline`.

## Evidence of real API calls

- Every API response carries `receipts[]`: endpoint, params, HTTP status, credits, time and a SHA-256 of the body. Select any underlined number on the site to see it.
- Saved runs: 383 calls with a Startup key and 149 keyless (3 Dec), a 200-frame WebSocket transcript, a full live scan (7 Dec) and an MCP session against the live server.
- Live counters: `/api/health`, `/api/usage`, `/api/version` (the commit that is live).

One real call, saved on 3 Dec 2026 04:33 UTC with the Startup key ([raw JSON](https://github.com/ikhwanhsn/syra-cmc-lp-radar/blob/main/docs/evidence/2026-12-03T04-33-03Z/calls/003-v4-dex-spot-pairs-latest.json)). The key is sent only from the server, in a header ([src/cmc/transport.ts](https://github.com/ikhwanhsn/syra-cmc-lp-radar/blob/main/src/cmc/transport.ts)):

```ts
const headers: Record<string, string> = { Accept: 'application/json' };
if (key) headers['X-CMC_PRO_API_KEY'] = key;
```

```http
GET https://pro-api.coinmarketcap.com/v4/dex/spot-pairs/latest?network_slug=solana&dex_slug=meteora-dlmm&sort=volume_24h&sort_dir=desc&limit=100&liquidity_min=20000&volume_24h_min=50000
X-CMC_PRO_API_KEY: [REDACTED]
```

Response (HTTP 200, 717 ms, 100 pools, trimmed to the first one):

```json
{
  "status": { "timestamp": "2026-12-03T04:33:05.974Z", "error_code": "0", "elapsed": 451, "credit_count": 1 },
  "data": [
    {
      "name": "ANT/USDC",
      "contract_address": "FJs4LN9SpSUW5gdePMbBitncsLfh7ZvE7r4XaVUQ7LXt",
      "dex_slug": "meteora-dlmm",
      "network_slug": "Solana",
      "quote": [
        {
          "price": 114.1494395978528,
          "volume_24h": 20585018.071251035,
          "liquidity": 429575.9745974111,
          "percent_change_price_24h": 0.0523
        }
      ]
    }
  ]
}
```

Tidewatch stores this as a receipt with the SHA-256 of the full body (`25a4c36e…a685a9`), and every number built from it links back to it.

## What the CMC API made possible

One provider gave pools, LP events with wallet addresses, token security, holders, candles and market context, and most of it works without a key. The on-chain WebSocket streams LP adds and removes as they happen, which is what makes repeat-LP tracking and exit alerts possible.

## Where it got in the way

16 items with saved responses and repro commands in `docs/API_FEEDBACK.md`. The top three: LP events carry no pool address, DLMM pool candles come back empty, and `pool_metric` WebSocket frames have no volume.

## Tested, not proven yet

The idea behind the ranking is that pools which ran and then cooled are calmer places to LP than a frenzy. A 14-day replay of 60 tokens is too small to confirm it: median next-24h drawdown was 16.3% for cooled-like (16 samples, 3 tokens) against 29.5% for frenzy-like (10 samples, 9 tokens), below our own bar of 10 samples and 5 tokens per class. The site says so on the landing page and the judge tour.

## Known limitations

1. CMC has no DLMM fee tier or bin step, so turnover stands in for fee/TVL.
2. LP flow is per token, quote and DEX, shared by sibling pools, because CMC LP events have no pool address.
3. The safety gate is strict: wrapped assets with a freeze authority (cbBTC, XAUt0) are kept out. Read RISK_BLOCK as "check this yourself".
4. The rule thresholds come from a small, survivor-biased sample (Syra research, 12 tokens).
5. When the free hackathon key returns to Basic after close, Tidewatch notices, switches to CMC's keyless API, checks 10 pools in depth instead of 40, polls instead of streaming, and says so in a banner.

## Pre-existing work and what is new

Syra (https://syraa.fun) is a pre-existing project by the same author. This repo, its CMC integration and everything above were built from 3 to 9 December 2026 for this hackathon. The rule thresholds come from earlier Syra research and are named in `src/core/rules.ts`.
````

## X post (paste after the BUIDL draft exists; attach the video file natively, Premium account)

```text
Tidewatch, built on the @CoinMarketCap API: a Meteora DLMM radar that shows LPs which Solana pools to skip, with the CMC call behind every number. CMC's DEX API and on-chain WebSocket made it possible.

Demo video below 👇
BUIDL: https://dorahacks.io/build/53850
#BuildwithCMC
```

First reply (keeps a video link in the thread, since the rules ask for one): "Full demo: https://youtu.be/YVd37cIOP1c
Try it: https://radar.syraa.fun/judge"

Optional second reply: "On 7 Dec, of 200 Meteora DLMM pools CMC listed, Tidewatch kept 38 out before anyone deposits. Try it: https://radar.syraa.fun/judge". Keep API criticism out of the X post; it belongs in the BUIDL and the README.
