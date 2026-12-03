# CMC API feedback

Every item was reproduced on 2026-12-03 (UTC). Items 1 to 12 were found without a key and items 13 to 16 with a Startup key. Keyless calls go through `https://pro-api.coinmarketcap.com/public-api`. Links point to the saved responses. To rerun with a key, use `https://pro-api.coinmarketcap.com` and add `-H "X-CMC_PRO_API_KEY: [REDACTED]"`.

## What the CMC API made possible

- **LP events with the wallet address.** `liquidity-change/list` gives the maker, USD value, token amounts and transaction. Repeat LPs, net flow and exit alerts all come from this one endpoint.
- **One provider for the whole decision.** Pools, LP events, security, holders, candles and market context share one client and one receipt format.
- **Keyless access to the core data.** A judge can run the radar live without signing up.
- **`credit_count` in each response.** The budget guard and the cost figures use it directly.
- **`liquidity-change/list` filters that work.** `minVolume` and paging with `lastId` behaved as documented.

## Where it got in the way

Evidence folder: [evidence/2026-12-03T03-44-36Z](evidence/2026-12-03T03-44-36Z/SUMMARY.md). In the commands, `B=https://pro-api.coinmarketcap.com/public-api` and `T=65iH8k736QNhuUHm1tt8X7yJXpJ517HPPq8BrVdwring`.

### 1. LP events have no pool address

- Endpoint: `GET /v1/dex/liquidity-change/list`
- Expected: a pool address, so flow can be assigned to one pool.
- Actual: token pair, DEX id and program (`f`) only. Two pools of the same pair on one DEX cannot be told apart.
- Evidence: [009](evidence/2026-12-03T03-44-36Z/calls/009-v1-dex-liquidity-change-list.json)
- Repro: `curl "$B/v1/dex/liquidity-change/list?platform=solana&address=$T&limit=20&sortBy=ts&sortType=desc"`

### 2. Spot-pairs filters are not applied

- Endpoint: `GET /v4/dex/spot-pairs/latest` with `liquidity_min=20000&volume_24h_min=50000`
- Expected: no row below either minimum.
- Actual: 59 of 200 rows below the liquidity minimum and 16 below the volume minimum. One row had zero liquidity; 24 had volume above 200x liquidity.
- Evidence: [002](evidence/2026-12-03T03-44-36Z/calls/002-v4-dex-spot-pairs-latest.json), [003](evidence/2026-12-03T03-44-36Z/calls/003-v4-dex-spot-pairs-latest.json)
- Repro: `curl "$B/v4/dex/spot-pairs/latest?network_slug=solana&dex_slug=meteora-dlmm&sort=volume_24h&sort_dir=desc&limit=100&liquidity_min=20000&volume_24h_min=50000"`

### 3. Spot-pairs paging stops at 200 rows

- Same endpoint, third page with the returned `scroll_id`.
- Expected: more pools, or no `scroll_id` on the last page.
- Actual: page 2 is full and returns a `scroll_id`; page 3 is HTTP 200 with an empty list and costs a credit.
- Evidence: [004](evidence/2026-12-03T03-44-36Z/calls/004-v4-dex-spot-pairs-latest.json)
- Repro: the command above with `&scroll_id=MjAw`

### 4. Spot-pairs has no pool age, and `aux` has no effect

- Same endpoint, with `aux=pool_created,num_transactions_24h`.
- Expected: `created_at` filled, or the two extra fields.
- Actual: `created_at` null on 200 of 200 rows; the aux fields are missing. Age needs one extra `token/pools` call per token.
- Evidence: [148](evidence/2026-12-03T03-44-36Z/calls/148-v4-dex-spot-pairs-latest.json)
- Repro: `curl "$B/v4/dex/spot-pairs/latest?network_slug=solana&dex_slug=meteora-dlmm&limit=5&aux=pool_created,num_transactions_24h"`

### 5. DLMM pool candles are empty

- Endpoint: `GET /v1/k-line/candles` with a Meteora DLMM pool address.
- Expected: hourly candles for a pool with six-figure daily volume.
- Actual: `data: []` with error code 0. The token address works.
- Evidence: [145](evidence/2026-12-03T03-44-36Z/calls/145-v1-k-line-candles.json)
- Repro: `curl "$B/v1/k-line/candles?platform=solana&address=5zXu4FATpAK1fEfReQYCUuxAydo4eUTLEpeYAPuzWzbn&interval=1h&unit=usd&limit=30"`

### 6. Candle highs contain bad wicks

- Same endpoint, token addresses.
- Expected: highs near traded prices.
- Actual: 10 of 6,439 saved candles have a high more than 10x above both open and close; the worst is about 13,676x. A drawdown measured from highs is unusable, so we use the highest hourly close.
- Evidence: the candle files in [calls/](evidence/2026-12-03T03-44-36Z/calls)

### 7. Without a window, some candle series start far in the past

- Endpoint: `GET /v1/k-line/candles`, an Ethereum pool, `limit=10`, no `from` or `to`.
- Expected: the latest 10 candles, as for Solana tokens.
- Actual: candles from 28 July 2025.
- Evidence: [147](evidence/2026-12-03T03-44-36Z/calls/147-v1-k-line-candles.json)
- Repro: `curl "$B/v1/k-line/candles?platform=ethereum&address=0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640&interval=1h&limit=10"`

### 8. Time windows return 403 on endpoints listed as keyless

- Endpoints: `liquidity-change/list` with `startTime`/`endTime`, and `k-line/candles` with `from`/`to`.
- Expected: the window, or a plan note next to those parameters in the docs.
- Actual: HTTP 403, error 1013, "doesn't support historical data access", even for the last 24 hours.
- Evidence: [144](evidence/2026-12-03T03-44-36Z/calls/144-v1-dex-liquidity-change-list.json), [146](evidence/2026-12-03T03-44-36Z/calls/146-v1-k-line-candles.json)
- Repro: `curl "$B/v1/dex/liquidity-change/list?platform=solana&address=$T&limit=20&startTime=1796183600459&endTime=1796270000459"`

### 9. `token/pools` ignores `size`

- Endpoint: `GET /v1/dex/token/pools` with `size=100` for wrapped SOL.
- Expected: up to 100 pools. Actual: 20.
- Evidence: [149](evidence/2026-12-03T03-44-36Z/calls/149-v1-dex-token-pools.json)
- Repro: `curl "$B/v1/dex/token/pools?platform=solana&address=So11111111111111111111111111111111111111112&size=100"`

### 10. Four naming styles for the same two parameters

- `network_slug` + `contract_address` (pairs), `platform` + `address` (token, candles, liquidity), `platformName` + `address` (security), `platform` + `tokenAddress` (holders). `holders/count` with `address` returns error 4002.
- `error_code` is a string on DEX endpoints and a number on others.
- Evidence: [143](evidence/2026-12-03T03-44-36Z/calls/143-v1-dex-holders-count.json)
- Repro: `curl "$B/v1/dex/holders/count?platform=solana&address=$T"`

### 11. Keyless rate limits need guesswork

- Expected: a published keyless limit.
- Actual: HTTP 429 with error 1022 after a few calls, recovering after tens of seconds. A 24-pool scan needed 171 calls including retries. Retried 429 bodies are not saved; the count is in the run summary.

### 12. Candle timestamps are milliseconds

- The docs say seconds. Responses use milliseconds (`1753725600000` in [147](evidence/2026-12-03T03-44-36Z/calls/147-v1-k-line-candles.json)).

## Found with a Startup key

Evidence folder: [evidence/2026-12-03T04-33-03Z](evidence/2026-12-03T04-33-03Z/SUMMARY.md). Items 1 to 5, 7, 9 and 10 repeated there, so they are not plan limits. Item 8 did not: time windows work on this plan.

### 13. `pool_metric` frames have no volume

- Channel: `onchain@pool_metric`
- Expected: USD buy and sell volume per window (`bvu`, `svu`).
- Actual: zero in all 74 frames, over 13 pools, for 1h and 24h, while `ut` (unique traders) was in the thousands. A live volume alert cannot work.
- Evidence: [ws-transcript.jsonl](evidence/2026-12-03T04-33-03Z/ws-transcript.jsonl)
- Repro: subscribe to `onchain@pool_metric` with `{"platform_id":16,"pool_address":["zxTpi4BtaWX3mgdAPoezkMD1hxx8CdeCfrqXMWvSCLX"]}`

### 14. `meme/list` is blocked before the API

- Endpoint: `POST /v1/dex/meme/list`, body `{"limit":100}`
- Expected: a list, or a CMC JSON error.
- Actual: HTTP 403 with a CDN HTML page ("Request blocked"). Other POST endpoints worked with the same key. One attempt only.
- Evidence: [006](evidence/2026-12-03T04-33-03Z/calls/006-v1-dex-meme-list.json)
- Repro: `curl -X POST -H "X-CMC_PRO_API_KEY: [REDACTED]" -H "Content-Type: application/json" -d '{"limit":100}' "https://pro-api.coinmarketcap.com/v1/dex/meme/list"`

### 15. Spot-pairs ignores small `limit` values

- Expected: 5 rows for `limit=5`. Actual: 100.
- Evidence: [382](evidence/2026-12-03T04-33-03Z/calls/382-v4-dex-spot-pairs-latest.json)
- Repro: the command in item 4

### 16. The same LP event has other names on REST and WebSocket

- REST uses `tu`, `m`, `txn`. WebSocket uses `vu`, `ma`, `tx`. Neither has a pool address.
- Evidence: [378](evidence/2026-12-03T04-33-03Z/calls/378-v1-dex-liquidity-change-list.json), [ws-transcript.jsonl](evidence/2026-12-03T04-33-03Z/ws-transcript.jsonl)

### What worked well

The WebSocket accepted all 39 subscriptions. Liquidity frames arrived a median of 0.6 s after the event timestamp (worst 1.3 s, 82 events), with no duplicates.

## Suggestions

1. **One pool snapshot endpoint**: liquidity, volume, age, fee tier, bin step, 24h LP adds and removes. It would replace several calls per pool here.
2. **Consistent parameter names** for platform and address across DEX endpoints.
3. **Publish the WebSocket message rate per channel**, so credit use can be estimated before subscribing. We saw 156 data frames in about 100 s on 39 subscriptions.
4. Put the pool address on liquidity events (REST and WebSocket).
