# CMC evidence run, 2026-12-03T04:33:03.794Z

- Mode: keyed. Finished 2026-12-03T04:35:48.811Z.
- Calls saved: 383. credit_count total: 478.
- One scan: 367 calls, credit_count 464, 40 pools enriched at most.
- WebSocket: 200 frames, server sub_count 39.
- Retried 429 answers are not saved. Credit counter today: 483.0 billed, 736 reported keyless.
- Universe: 200 pools; 1 with zero liquidity; 23 above 200x volume/liquidity; 60 below the liquidity_min that was sent; created_at null on 200.

## Per endpoint

| Endpoint | Calls | HTTP 200 | credit_count |
|---|---|---|---|
| `GET /v1/dex/platform/list` | 1 | 1 | 1 |
| `GET /v1/key/info` | 1 | 1 | 0 |
| `GET /v4/dex/spot-pairs/latest` | 4 | 4 | 4 |
| `POST /v1/dex/meme/list` | 1 | 0 | 0 |
| `POST /v1/dex/gainer-loser/list` | 1 | 1 | 1 |
| `POST /v1/dex/new/list` | 1 | 1 | 1 |
| `POST /v1/dex/tokens/trending/list` | 1 | 1 | 1 |
| `GET /v1/dex/token/pools` | 37 | 37 | 37 |
| `GET /v1/k-line/candles` | 46 | 46 | 144 |
| `GET /v1/dex/liquidity-change/list` | 173 | 173 | 173 |
| `GET /v1/dex/security/detail` | 36 | 36 | 36 |
| `GET /v1/dex/holders/count` | 37 | 36 | 36 |
| `GET /v1/dex/holders/trend/list` | 36 | 36 | 36 |
| `GET /v3/fear-and-greed/latest` | 1 | 1 | 1 |
| `GET /v1/altcoin-season-index/latest` | 1 | 1 | 1 |
| `GET /v1/global-metrics/quotes/latest` | 1 | 1 | 1 |
| `GET /v3/cryptocurrency/quotes/latest` | 1 | 1 | 1 |
| `GET /v5/cryptocurrency/ohlcv/historical` | 1 | 1 | 1 |
| `GET /v4/dex/pairs/quotes/latest` | 1 | 1 | 1 |
| `GET /v1/dex/token` | 1 | 1 | 1 |
| `POST /v1/dex/token/price/batch` | 1 | 1 | 1 |

## Every call

| # | Method | Endpoint | HTTP | error_code | credit_count | Fetched (UTC) | File | Note |
|---|---|---|---|---|---|---|---|---|
| 1 | GET | `/v1/dex/platform/list` | 200 | 0 | 1 | 2026-12-03T04:33:04.623Z | [file](calls/001-v1-dex-platform-list.json) |  |
| 2 | GET | `/v1/key/info` | 200 | 0 | 0 | 2026-12-03T04:33:05.362Z | [file](calls/002-v1-key-info.json) |  |
| 3 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T04:33:06.090Z | [file](calls/003-v4-dex-spot-pairs-latest.json) |  |
| 4 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T04:33:07.514Z | [file](calls/004-v4-dex-spot-pairs-latest.json) |  |
| 5 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T04:33:07.951Z | [file](calls/005-v4-dex-spot-pairs-latest.json) |  |
| 6 | POST | `/v1/dex/meme/list` | 403 | - | 0 | 2026-12-03T04:33:08.473Z | [file](calls/006-v1-dex-meme-list.json) |  |
| 7 | POST | `/v1/dex/gainer-loser/list` | 200 | 0 | 1 | 2026-12-03T04:33:08.952Z | [file](calls/007-v1-dex-gainer-loser-list.json) |  |
| 8 | POST | `/v1/dex/new/list` | 200 | 0 | 1 | 2026-12-03T04:33:09.294Z | [file](calls/008-v1-dex-new-list.json) |  |
| 9 | POST | `/v1/dex/tokens/trending/list` | 200 | 0 | 1 | 2026-12-03T04:33:09.508Z | [file](calls/009-v1-dex-tokens-trending-list.json) |  |
| 10 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:10.190Z | [file](calls/010-v1-dex-token-pools.json) |  |
| 11 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:10.264Z | [file](calls/011-v1-k-line-candles.json) |  |
| 12 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:10.312Z | [file](calls/012-v1-dex-liquidity-change-list.json) |  |
| 13 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:10.351Z | [file](calls/013-v1-dex-security-detail.json) |  |
| 14 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:10.543Z | [file](calls/014-v1-dex-holders-count.json) |  |
| 15 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:10.659Z | [file](calls/015-v1-dex-holders-trend-list.json) |  |
| 16 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:10.781Z | [file](calls/016-v1-dex-token-pools.json) |  |
| 17 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:11.004Z | [file](calls/017-v1-dex-security-detail.json) |  |
| 18 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:11.168Z | [file](calls/018-v1-k-line-candles.json) |  |
| 19 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:11.274Z | [file](calls/019-v1-dex-holders-count.json) |  |
| 20 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:11.276Z | [file](calls/020-v1-dex-liquidity-change-list.json) |  |
| 21 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:11.399Z | [file](calls/021-v1-dex-holders-trend-list.json) |  |
| 22 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:11.596Z | [file](calls/022-v1-dex-token-pools.json) |  |
| 23 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:11.855Z | [file](calls/023-v1-dex-liquidity-change-list.json) |  |
| 24 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:11.887Z | [file](calls/024-v1-k-line-candles.json) |  |
| 25 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:11.892Z | [file](calls/025-v1-dex-security-detail.json) |  |
| 26 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:12.063Z | [file](calls/026-v1-dex-holders-count.json) |  |
| 27 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:12.129Z | [file](calls/027-v1-dex-holders-trend-list.json) |  |
| 28 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:12.398Z | [file](calls/028-v1-dex-token-pools.json) |  |
| 29 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:12.642Z | [file](calls/029-v1-dex-liquidity-change-list.json) |  |
| 30 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:12.670Z | [file](calls/030-v1-dex-security-detail.json) |  |
| 31 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:12.797Z | [file](calls/031-v1-dex-holders-count.json) |  |
| 32 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:12.932Z | [file](calls/032-v1-dex-holders-trend-list.json) |  |
| 33 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:13.123Z | [file](calls/033-v1-dex-token-pools.json) |  |
| 34 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:13.229Z | [file](calls/034-v1-k-line-candles.json) |  |
| 35 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:13.349Z | [file](calls/035-v1-k-line-candles.json) |  |
| 36 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:13.424Z | [file](calls/036-v1-dex-liquidity-change-list.json) |  |
| 37 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:13.445Z | [file](calls/037-v1-dex-security-detail.json) |  |
| 38 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:13.689Z | [file](calls/038-v1-dex-holders-count.json) |  |
| 39 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:13.737Z | [file](calls/039-v1-dex-holders-trend-list.json) |  |
| 40 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:13.929Z | [file](calls/040-v1-dex-liquidity-change-list.json) |  |
| 41 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.038Z | [file](calls/041-v1-dex-liquidity-change-list.json) |  |
| 42 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.179Z | [file](calls/042-v1-dex-liquidity-change-list.json) |  |
| 43 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.345Z | [file](calls/043-v1-dex-liquidity-change-list.json) |  |
| 44 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.447Z | [file](calls/044-v1-dex-liquidity-change-list.json) |  |
| 45 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.579Z | [file](calls/045-v1-dex-liquidity-change-list.json) |  |
| 46 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.740Z | [file](calls/046-v1-dex-liquidity-change-list.json) |  |
| 47 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.776Z | [file](calls/047-v1-dex-liquidity-change-list.json) |  |
| 48 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:14.894Z | [file](calls/048-v1-dex-liquidity-change-list.json) |  |
| 49 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.056Z | [file](calls/049-v1-dex-liquidity-change-list.json) |  |
| 50 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.270Z | [file](calls/050-v1-dex-liquidity-change-list.json) |  |
| 51 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.312Z | [file](calls/051-v1-dex-liquidity-change-list.json) |  |
| 52 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.543Z | [file](calls/052-v1-dex-liquidity-change-list.json) |  |
| 53 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.621Z | [file](calls/053-v1-dex-liquidity-change-list.json) |  |
| 54 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.674Z | [file](calls/054-v1-dex-liquidity-change-list.json) |  |
| 55 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.842Z | [file](calls/055-v1-dex-liquidity-change-list.json) |  |
| 56 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:15.954Z | [file](calls/056-v1-dex-liquidity-change-list.json) |  |
| 57 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:16.242Z | [file](calls/057-v1-dex-liquidity-change-list.json) |  |
| 58 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:16.262Z | [file](calls/058-v1-dex-liquidity-change-list.json) |  |
| 59 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:16.383Z | [file](calls/059-v1-dex-liquidity-change-list.json) |  |
| 60 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:16.509Z | [file](calls/060-v1-dex-token-pools.json) |  |
| 61 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:16.636Z | [file](calls/061-v1-k-line-candles.json) |  |
| 62 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:16.837Z | [file](calls/062-v1-dex-security-detail.json) |  |
| 63 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:16.838Z | [file](calls/063-v1-dex-liquidity-change-list.json) |  |
| 64 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:17.012Z | [file](calls/064-v1-dex-holders-count.json) |  |
| 65 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:17.067Z | [file](calls/065-v1-dex-holders-trend-list.json) |  |
| 66 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:17.299Z | [file](calls/066-v1-dex-token-pools.json) |  |
| 67 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:17.532Z | [file](calls/067-v1-k-line-candles.json) |  |
| 68 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:17.561Z | [file](calls/068-v1-dex-liquidity-change-list.json) |  |
| 69 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:17.563Z | [file](calls/069-v1-dex-security-detail.json) |  |
| 70 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:17.676Z | [file](calls/070-v1-dex-holders-count.json) |  |
| 71 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:17.883Z | [file](calls/071-v1-dex-holders-trend-list.json) |  |
| 72 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:18.029Z | [file](calls/072-v1-dex-token-pools.json) |  |
| 73 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:18.302Z | [file](calls/073-v1-k-line-candles.json) |  |
| 74 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:18.344Z | [file](calls/074-v1-dex-security-detail.json) |  |
| 75 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:18.374Z | [file](calls/075-v1-dex-liquidity-change-list.json) |  |
| 76 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:18.464Z | [file](calls/076-v1-dex-holders-trend-list.json) |  |
| 77 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:18.608Z | [file](calls/077-v1-dex-holders-count.json) |  |
| 78 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:18.782Z | [file](calls/078-v1-dex-token-pools.json) |  |
| 79 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:19.048Z | [file](calls/079-v1-dex-liquidity-change-list.json) |  |
| 80 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:19.111Z | [file](calls/080-v1-k-line-candles.json) |  |
| 81 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:19.154Z | [file](calls/081-v1-dex-security-detail.json) |  |
| 82 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:19.269Z | [file](calls/082-v1-dex-holders-count.json) |  |
| 83 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:19.378Z | [file](calls/083-v1-dex-holders-trend-list.json) |  |
| 84 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:19.531Z | [file](calls/084-v1-dex-token-pools.json) |  |
| 85 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:19.810Z | [file](calls/085-v1-dex-liquidity-change-list.json) |  |
| 86 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:19.982Z | [file](calls/086-v1-dex-security-detail.json) |  |
| 87 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:20.060Z | [file](calls/087-v1-dex-holders-count.json) |  |
| 88 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:20.240Z | [file](calls/088-v1-dex-holders-trend-list.json) |  |
| 89 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:20.291Z | [file](calls/089-v1-dex-liquidity-change-list.json) |  |
| 90 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:20.512Z | [file](calls/090-v1-dex-liquidity-change-list.json) |  |
| 91 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:20.601Z | [file](calls/091-v1-dex-liquidity-change-list.json) |  |
| 92 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:20.635Z | [file](calls/092-v1-k-line-candles.json) |  |
| 93 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:20.736Z | [file](calls/093-v1-dex-liquidity-change-list.json) |  |
| 94 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.033Z | [file](calls/094-v1-dex-liquidity-change-list.json) |  |
| 95 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.035Z | [file](calls/095-v1-dex-liquidity-change-list.json) |  |
| 96 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.205Z | [file](calls/096-v1-dex-liquidity-change-list.json) |  |
| 97 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.316Z | [file](calls/097-v1-dex-liquidity-change-list.json) |  |
| 98 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.449Z | [file](calls/098-v1-dex-liquidity-change-list.json) |  |
| 99 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.579Z | [file](calls/099-v1-dex-liquidity-change-list.json) |  |
| 100 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.676Z | [file](calls/100-v1-dex-liquidity-change-list.json) |  |
| 101 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:21.828Z | [file](calls/101-v1-dex-liquidity-change-list.json) |  |
| 102 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.082Z | [file](calls/102-v1-dex-liquidity-change-list.json) |  |
| 103 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.108Z | [file](calls/103-v1-dex-liquidity-change-list.json) |  |
| 104 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.266Z | [file](calls/104-v1-dex-liquidity-change-list.json) |  |
| 105 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.471Z | [file](calls/105-v1-dex-liquidity-change-list.json) |  |
| 106 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.576Z | [file](calls/106-v1-dex-liquidity-change-list.json) |  |
| 107 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.616Z | [file](calls/107-v1-dex-liquidity-change-list.json) |  |
| 108 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.866Z | [file](calls/108-v1-dex-liquidity-change-list.json) |  |
| 109 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:22.945Z | [file](calls/109-v1-dex-token-pools.json) |  |
| 110 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:22.947Z | [file](calls/110-v1-dex-liquidity-change-list.json) |  |
| 111 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:23.252Z | [file](calls/111-v1-dex-liquidity-change-list.json) |  |
| 112 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:23.459Z | [file](calls/112-v1-dex-holders-count.json) |  |
| 113 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:23.466Z | [file](calls/113-v1-dex-security-detail.json) |  |
| 114 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:23.582Z | [file](calls/114-v1-dex-holders-trend-list.json) |  |
| 115 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:23.729Z | [file](calls/115-v1-dex-token-pools.json) |  |
| 116 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:23.915Z | [file](calls/116-v1-k-line-candles.json) |  |
| 117 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:24.075Z | [file](calls/117-v1-k-line-candles.json) |  |
| 118 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:24.177Z | [file](calls/118-v1-dex-security-detail.json) |  |
| 119 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:24.178Z | [file](calls/119-v1-dex-liquidity-change-list.json) |  |
| 120 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:24.305Z | [file](calls/120-v1-dex-holders-count.json) |  |
| 121 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:24.403Z | [file](calls/121-v1-dex-holders-trend-list.json) |  |
| 122 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:24.658Z | [file](calls/122-v1-dex-token-pools.json) |  |
| 123 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:24.754Z | [file](calls/123-v1-dex-liquidity-change-list.json) |  |
| 124 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:24.898Z | [file](calls/124-v1-dex-holders-count.json) |  |
| 125 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:24.940Z | [file](calls/125-v1-k-line-candles.json) |  |
| 126 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:25.225Z | [file](calls/126-v1-dex-holders-trend-list.json) |  |
| 127 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:25.227Z | [file](calls/127-v1-dex-security-detail.json) |  |
| 128 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:25.322Z | [file](calls/128-v1-dex-token-pools.json) |  |
| 129 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:25.609Z | [file](calls/129-v1-dex-liquidity-change-list.json) |  |
| 130 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:25.611Z | [file](calls/130-v1-k-line-candles.json) |  |
| 131 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:25.680Z | [file](calls/131-v1-dex-security-detail.json) |  |
| 132 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:26.057Z | [file](calls/132-v1-dex-holders-count.json) |  |
| 133 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:26.119Z | [file](calls/133-v1-dex-token-pools.json) |  |
| 134 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:26.126Z | [file](calls/134-v1-dex-holders-trend-list.json) |  |
| 135 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:26.392Z | [file](calls/135-v1-dex-liquidity-change-list.json) |  |
| 136 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:26.500Z | [file](calls/136-v1-dex-security-detail.json) |  |
| 137 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:26.737Z | [file](calls/137-v1-dex-holders-count.json) |  |
| 138 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:26.759Z | [file](calls/138-v1-dex-holders-trend-list.json) |  |
| 139 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:26.964Z | [file](calls/139-v1-dex-liquidity-change-list.json) |  |
| 140 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:27.054Z | [file](calls/140-v1-dex-liquidity-change-list.json) |  |
| 141 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:27.180Z | [file](calls/141-v1-k-line-candles.json) |  |
| 142 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:27.322Z | [file](calls/142-v1-dex-liquidity-change-list.json) |  |
| 143 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:27.374Z | [file](calls/143-v1-dex-liquidity-change-list.json) |  |
| 144 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:27.492Z | [file](calls/144-v1-dex-liquidity-change-list.json) |  |
| 145 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:27.629Z | [file](calls/145-v1-dex-liquidity-change-list.json) |  |
| 146 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:27.829Z | [file](calls/146-v1-dex-liquidity-change-list.json) |  |
| 147 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:27.911Z | [file](calls/147-v1-dex-liquidity-change-list.json) |  |
| 148 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:28.127Z | [file](calls/148-v1-dex-liquidity-change-list.json) |  |
| 149 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:28.130Z | [file](calls/149-v1-dex-liquidity-change-list.json) |  |
| 150 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:28.427Z | [file](calls/150-v1-dex-liquidity-change-list.json) |  |
| 151 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:28.429Z | [file](calls/151-v1-dex-liquidity-change-list.json) |  |
| 152 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:28.531Z | [file](calls/152-v1-dex-liquidity-change-list.json) |  |
| 153 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:28.631Z | [file](calls/153-v1-dex-token-pools.json) |  |
| 154 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:28.872Z | [file](calls/154-v1-k-line-candles.json) |  |
| 155 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:28.937Z | [file](calls/155-v1-dex-liquidity-change-list.json) |  |
| 156 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:29.009Z | [file](calls/156-v1-dex-security-detail.json) |  |
| 157 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:29.136Z | [file](calls/157-v1-dex-holders-count.json) |  |
| 158 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:29.253Z | [file](calls/158-v1-dex-holders-trend-list.json) |  |
| 159 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:29.472Z | [file](calls/159-v1-dex-liquidity-change-list.json) |  |
| 160 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:29.556Z | [file](calls/160-v1-dex-liquidity-change-list.json) |  |
| 161 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:29.714Z | [file](calls/161-v1-dex-liquidity-change-list.json) |  |
| 162 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:30.010Z | [file](calls/162-v1-dex-liquidity-change-list.json) |  |
| 163 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:30.060Z | [file](calls/163-v1-dex-liquidity-change-list.json) |  |
| 164 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:30.170Z | [file](calls/164-v1-dex-liquidity-change-list.json) |  |
| 165 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:30.232Z | [file](calls/165-v1-dex-token-pools.json) |  |
| 166 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:30.469Z | [file](calls/166-v1-k-line-candles.json) |  |
| 167 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:30.535Z | [file](calls/167-v1-dex-liquidity-change-list.json) |  |
| 168 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:30.575Z | [file](calls/168-v1-dex-security-detail.json) |  |
| 169 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:30.730Z | [file](calls/169-v1-dex-holders-count.json) |  |
| 170 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:30.900Z | [file](calls/170-v1-dex-holders-trend-list.json) |  |
| 171 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:31.036Z | [file](calls/171-v1-dex-token-pools.json) |  |
| 172 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:31.301Z | [file](calls/172-v1-dex-liquidity-change-list.json) |  |
| 173 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:31.336Z | [file](calls/173-v1-dex-security-detail.json) |  |
| 174 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:31.517Z | [file](calls/174-v1-dex-holders-count.json) |  |
| 175 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:31.572Z | [file](calls/175-v1-dex-holders-trend-list.json) |  |
| 176 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:31.823Z | [file](calls/176-v1-dex-token-pools.json) |  |
| 177 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:31.971Z | [file](calls/177-v1-k-line-candles.json) |  |
| 178 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:32.050Z | [file](calls/178-v1-k-line-candles.json) |  |
| 179 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:32.075Z | [file](calls/179-v1-dex-liquidity-change-list.json) |  |
| 180 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:32.123Z | [file](calls/180-v1-dex-security-detail.json) |  |
| 181 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:32.311Z | [file](calls/181-v1-dex-holders-count.json) |  |
| 182 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:32.413Z | [file](calls/182-v1-dex-holders-trend-list.json) |  |
| 183 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:32.689Z | [file](calls/183-v1-dex-token-pools.json) |  |
| 184 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:32.879Z | [file](calls/184-v1-dex-liquidity-change-list.json) |  |
| 185 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:33.003Z | [file](calls/185-v1-k-line-candles.json) |  |
| 186 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:33.067Z | [file](calls/186-v1-dex-security-detail.json) |  |
| 187 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:33.183Z | [file](calls/187-v1-dex-holders-count.json) |  |
| 188 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:33.234Z | [file](calls/188-v1-dex-holders-trend-list.json) |  |
| 189 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:33.407Z | [file](calls/189-v1-dex-liquidity-change-list.json) |  |
| 190 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:33.619Z | [file](calls/190-v1-dex-liquidity-change-list.json) |  |
| 191 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:33.651Z | [file](calls/191-v1-dex-liquidity-change-list.json) |  |
| 192 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:33.804Z | [file](calls/192-v1-dex-liquidity-change-list.json) |  |
| 193 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:33.911Z | [file](calls/193-v1-dex-liquidity-change-list.json) |  |
| 194 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.103Z | [file](calls/194-v1-dex-liquidity-change-list.json) |  |
| 195 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.145Z | [file](calls/195-v1-dex-liquidity-change-list.json) |  |
| 196 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.276Z | [file](calls/196-v1-dex-liquidity-change-list.json) |  |
| 197 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.426Z | [file](calls/197-v1-dex-liquidity-change-list.json) |  |
| 198 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.664Z | [file](calls/198-v1-dex-liquidity-change-list.json) |  |
| 199 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.666Z | [file](calls/199-v1-dex-liquidity-change-list.json) |  |
| 200 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.750Z | [file](calls/200-v1-dex-liquidity-change-list.json) |  |
| 201 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:34.929Z | [file](calls/201-v1-dex-liquidity-change-list.json) |  |
| 202 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:35.036Z | [file](calls/202-v1-dex-liquidity-change-list.json) |  |
| 203 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:35.229Z | [file](calls/203-v1-dex-liquidity-change-list.json) |  |
| 204 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:35.276Z | [file](calls/204-v1-k-line-candles.json) |  |
| 205 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:35.434Z | [file](calls/205-v1-dex-token-pools.json) |  |
| 206 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:35.553Z | [file](calls/206-v1-dex-liquidity-change-list.json) |  |
| 207 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:35.710Z | [file](calls/207-v1-dex-security-detail.json) |  |
| 208 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:36.022Z | [file](calls/208-v1-dex-holders-count.json) |  |
| 209 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:36.084Z | [file](calls/209-v1-dex-liquidity-change-list.json) |  |
| 210 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:36.091Z | [file](calls/210-v1-dex-holders-trend-list.json) |  |
| 211 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:36.246Z | [file](calls/211-v1-dex-liquidity-change-list.json) |  |
| 212 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:36.342Z | [file](calls/212-v1-dex-liquidity-change-list.json) |  |
| 213 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:36.586Z | [file](calls/213-v1-dex-liquidity-change-list.json) |  |
| 214 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:36.792Z | [file](calls/214-v1-dex-token-pools.json) |  |
| 215 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:36.794Z | [file](calls/215-v1-dex-liquidity-change-list.json) |  |
| 216 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:36.922Z | [file](calls/216-v1-dex-liquidity-change-list.json) |  |
| 217 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:37.203Z | [file](calls/217-v1-dex-security-detail.json) |  |
| 218 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:37.226Z | [file](calls/218-v1-dex-holders-count.json) |  |
| 219 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:37.386Z | [file](calls/219-v1-dex-holders-trend-list.json) |  |
| 220 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:37.387Z | [file](calls/220-v1-k-line-candles.json) |  |
| 221 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:37.531Z | [file](calls/221-v1-dex-token-pools.json) |  |
| 222 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:37.915Z | [file](calls/222-v1-dex-holders-count.json) |  |
| 223 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:37.927Z | [file](calls/223-v1-k-line-candles.json) |  |
| 224 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:38.020Z | [file](calls/224-v1-dex-security-detail.json) |  |
| 225 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:38.028Z | [file](calls/225-v1-dex-liquidity-change-list.json) |  |
| 226 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:38.162Z | [file](calls/226-v1-dex-holders-trend-list.json) |  |
| 227 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:38.510Z | [file](calls/227-v1-dex-token-pools.json) |  |
| 228 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:38.567Z | [file](calls/228-v1-dex-liquidity-change-list.json) |  |
| 229 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:38.736Z | [file](calls/229-v1-dex-security-detail.json) |  |
| 230 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:38.759Z | [file](calls/230-v1-k-line-candles.json) |  |
| 231 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:38.877Z | [file](calls/231-v1-dex-holders-count.json) |  |
| 232 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:39.002Z | [file](calls/232-v1-dex-holders-trend-list.json) |  |
| 233 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:39.241Z | [file](calls/233-v1-dex-token-pools.json) |  |
| 234 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:39.493Z | [file](calls/234-v1-dex-security-detail.json) |  |
| 235 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:39.611Z | [file](calls/235-v1-dex-liquidity-change-list.json) |  |
| 236 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:39.633Z | [file](calls/236-v1-dex-holders-count.json) |  |
| 237 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:39.760Z | [file](calls/237-v1-dex-holders-trend-list.json) |  |
| 238 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:39.980Z | [file](calls/238-v1-dex-liquidity-change-list.json) |  |
| 239 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:40.110Z | [file](calls/239-v1-k-line-candles.json) |  |
| 240 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:40.290Z | [file](calls/240-v1-dex-liquidity-change-list.json) |  |
| 241 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:40.489Z | [file](calls/241-v1-dex-liquidity-change-list.json) |  |
| 242 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:40.561Z | [file](calls/242-v1-dex-liquidity-change-list.json) |  |
| 243 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:40.662Z | [file](calls/243-v1-dex-liquidity-change-list.json) |  |
| 244 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:40.764Z | [file](calls/244-v1-dex-liquidity-change-list.json) |  |
| 245 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:40.806Z | [file](calls/245-v1-dex-liquidity-change-list.json) |  |
| 246 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:41.045Z | [file](calls/246-v1-dex-liquidity-change-list.json) |  |
| 247 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:41.163Z | [file](calls/247-v1-dex-liquidity-change-list.json) |  |
| 248 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:41.292Z | [file](calls/248-v1-dex-liquidity-change-list.json) |  |
| 249 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:41.504Z | [file](calls/249-v1-dex-liquidity-change-list.json) |  |
| 250 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:41.536Z | [file](calls/250-v1-dex-liquidity-change-list.json) |  |
| 251 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:41.608Z | [file](calls/251-v1-dex-token-pools.json) |  |
| 252 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:41.904Z | [file](calls/252-v1-dex-liquidity-change-list.json) |  |
| 253 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:42.006Z | [file](calls/253-v1-dex-security-detail.json) |  |
| 254 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:42.008Z | [file](calls/254-v1-k-line-candles.json) |  |
| 255 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:42.098Z | [file](calls/255-v1-dex-holders-count.json) |  |
| 256 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:42.222Z | [file](calls/256-v1-dex-holders-trend-list.json) |  |
| 257 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:42.408Z | [file](calls/257-v1-dex-liquidity-change-list.json) |  |
| 258 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:42.518Z | [file](calls/258-v1-dex-token-pools.json) |  |
| 259 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:42.747Z | [file](calls/259-v1-dex-liquidity-change-list.json) |  |
| 260 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:42.863Z | [file](calls/260-v1-k-line-candles.json) |  |
| 261 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:42.885Z | [file](calls/261-v1-dex-security-detail.json) |  |
| 262 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:43.047Z | [file](calls/262-v1-dex-holders-count.json) |  |
| 263 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:43.086Z | [file](calls/263-v1-dex-holders-trend-list.json) |  |
| 264 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:43.436Z | [file](calls/264-v1-dex-liquidity-change-list.json) |  |
| 265 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:43.438Z | [file](calls/265-v1-dex-liquidity-change-list.json) |  |
| 266 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:43.590Z | [file](calls/266-v1-dex-liquidity-change-list.json) |  |
| 267 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:43.845Z | [file](calls/267-v1-dex-liquidity-change-list.json) |  |
| 268 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:43.887Z | [file](calls/268-v1-dex-liquidity-change-list.json) |  |
| 269 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:43.972Z | [file](calls/269-v1-dex-liquidity-change-list.json) |  |
| 270 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:44.281Z | [file](calls/270-v1-k-line-candles.json) |  |
| 271 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:44.387Z | [file](calls/271-v1-dex-token-pools.json) |  |
| 272 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:44.472Z | [file](calls/272-v1-dex-security-detail.json) |  |
| 273 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:44.498Z | [file](calls/273-v1-dex-liquidity-change-list.json) |  |
| 274 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:44.543Z | [file](calls/274-v1-dex-holders-count.json) |  |
| 275 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:44.717Z | [file](calls/275-v1-dex-holders-trend-list.json) |  |
| 276 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:44.920Z | [file](calls/276-v1-dex-liquidity-change-list.json) |  |
| 277 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:45.033Z | [file](calls/277-v1-dex-liquidity-change-list.json) |  |
| 278 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:45.173Z | [file](calls/278-v1-dex-token-pools.json) |  |
| 279 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:45.395Z | [file](calls/279-v1-k-line-candles.json) |  |
| 280 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:45.415Z | [file](calls/280-v1-dex-liquidity-change-list.json) |  |
| 281 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:45.574Z | [file](calls/281-v1-dex-security-detail.json) |  |
| 282 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:45.620Z | [file](calls/282-v1-dex-holders-count.json) |  |
| 283 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:45.737Z | [file](calls/283-v1-dex-holders-trend-list.json) |  |
| 284 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:45.921Z | [file](calls/284-v1-dex-token-pools.json) |  |
| 285 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:46.205Z | [file](calls/285-v1-k-line-candles.json) |  |
| 286 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:46.239Z | [file](calls/286-v1-dex-holders-count.json) |  |
| 287 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:46.337Z | [file](calls/287-v1-dex-liquidity-change-list.json) |  |
| 288 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:46.360Z | [file](calls/288-v1-dex-security-detail.json) |  |
| 289 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:46.509Z | [file](calls/289-v1-dex-holders-trend-list.json) |  |
| 290 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:46.840Z | [file](calls/290-v1-dex-liquidity-change-list.json) |  |
| 291 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.135Z | [file](calls/291-v1-dex-liquidity-change-list.json) |  |
| 292 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.245Z | [file](calls/292-v1-dex-liquidity-change-list.json) |  |
| 293 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.248Z | [file](calls/293-v1-dex-liquidity-change-list.json) |  |
| 294 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.249Z | [file](calls/294-v1-dex-liquidity-change-list.json) |  |
| 295 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.364Z | [file](calls/295-v1-dex-liquidity-change-list.json) |  |
| 296 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.651Z | [file](calls/296-v1-dex-liquidity-change-list.json) |  |
| 297 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.834Z | [file](calls/297-v1-dex-liquidity-change-list.json) |  |
| 298 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:47.901Z | [file](calls/298-v1-dex-liquidity-change-list.json) |  |
| 299 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:48.033Z | [file](calls/299-v1-dex-liquidity-change-list.json) |  |
| 300 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:48.142Z | [file](calls/300-v1-dex-token-pools.json) |  |
| 301 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:48.365Z | [file](calls/301-v1-k-line-candles.json) |  |
| 302 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:48.458Z | [file](calls/302-v1-dex-security-detail.json) |  |
| 303 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:48.559Z | [file](calls/303-v1-dex-liquidity-change-list.json) |  |
| 304 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:48.605Z | [file](calls/304-v1-dex-holders-count.json) |  |
| 305 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:48.777Z | [file](calls/305-v1-dex-holders-trend-list.json) |  |
| 306 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:49.009Z | [file](calls/306-v1-dex-token-pools.json) |  |
| 307 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:49.058Z | [file](calls/307-v1-dex-liquidity-change-list.json) |  |
| 308 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T04:33:49.096Z | [file](calls/308-v1-k-line-candles.json) |  |
| 309 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:49.343Z | [file](calls/309-v1-dex-security-detail.json) |  |
| 310 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:49.345Z | [file](calls/310-v1-dex-liquidity-change-list.json) |  |
| 311 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:49.464Z | [file](calls/311-v1-dex-holders-count.json) |  |
| 312 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:49.674Z | [file](calls/312-v1-dex-holders-trend-list.json) |  |
| 313 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:49.866Z | [file](calls/313-v1-dex-liquidity-change-list.json) |  |
| 314 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:49.894Z | [file](calls/314-v1-dex-liquidity-change-list.json) |  |
| 315 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:50.032Z | [file](calls/315-v1-dex-liquidity-change-list.json) |  |
| 316 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:50.191Z | [file](calls/316-v1-dex-liquidity-change-list.json) |  |
| 317 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:50.393Z | [file](calls/317-v1-dex-liquidity-change-list.json) |  |
| 318 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:50.395Z | [file](calls/318-v1-dex-liquidity-change-list.json) |  |
| 319 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:50.536Z | [file](calls/319-v1-dex-liquidity-change-list.json) |  |
| 320 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:50.654Z | [file](calls/320-v1-dex-liquidity-change-list.json) |  |
| 321 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:50.806Z | [file](calls/321-v1-dex-token-pools.json) |  |
| 322 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T04:33:50.837Z | [file](calls/322-v1-k-line-candles.json) |  |
| 323 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:51.010Z | [file](calls/323-v1-dex-liquidity-change-list.json) |  |
| 324 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:51.105Z | [file](calls/324-v1-dex-security-detail.json) |  |
| 325 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:51.220Z | [file](calls/325-v1-dex-holders-count.json) |  |
| 326 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:51.443Z | [file](calls/326-v1-dex-holders-trend-list.json) |  |
| 327 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:51.564Z | [file](calls/327-v1-dex-liquidity-change-list.json) |  |
| 328 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:51.826Z | [file](calls/328-v1-dex-token-pools.json) |  |
| 329 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:51.827Z | [file](calls/329-v1-dex-liquidity-change-list.json) |  |
| 330 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:52.019Z | [file](calls/330-v1-dex-liquidity-change-list.json) |  |
| 331 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:52.089Z | [file](calls/331-v1-dex-security-detail.json) |  |
| 332 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:52.184Z | [file](calls/332-v1-k-line-candles.json) |  |
| 333 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:52.275Z | [file](calls/333-v1-dex-holders-count.json) |  |
| 334 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:52.487Z | [file](calls/334-v1-dex-holders-trend-list.json) |  |
| 335 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:52.588Z | [file](calls/335-v1-dex-token-pools.json) |  |
| 336 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:52.858Z | [file](calls/336-v1-dex-liquidity-change-list.json) |  |
| 337 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:52.956Z | [file](calls/337-v1-dex-security-detail.json) |  |
| 338 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:53.032Z | [file](calls/338-v1-dex-holders-count.json) |  |
| 339 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:53.184Z | [file](calls/339-v1-dex-holders-trend-list.json) |  |
| 340 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:53.280Z | [file](calls/340-v1-k-line-candles.json) |  |
| 341 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:53.361Z | [file](calls/341-v1-dex-liquidity-change-list.json) |  |
| 342 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:53.536Z | [file](calls/342-v1-dex-liquidity-change-list.json) |  |
| 343 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:53.742Z | [file](calls/343-v1-dex-liquidity-change-list.json) |  |
| 344 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:53.831Z | [file](calls/344-v1-dex-liquidity-change-list.json) |  |
| 345 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:53.873Z | [file](calls/345-v1-dex-liquidity-change-list.json) |  |
| 346 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:54.122Z | [file](calls/346-v1-dex-liquidity-change-list.json) |  |
| 347 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:33:54.281Z | [file](calls/347-v1-dex-token-pools.json) |  |
| 348 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:54.285Z | [file](calls/348-v1-dex-liquidity-change-list.json) |  |
| 349 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:54.585Z | [file](calls/349-v1-dex-liquidity-change-list.json) |  |
| 350 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T04:33:54.715Z | [file](calls/350-v1-dex-security-detail.json) |  |
| 351 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T04:33:54.749Z | [file](calls/351-v1-dex-holders-count.json) |  |
| 352 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:54.842Z | [file](calls/352-v1-k-line-candles.json) |  |
| 353 | GET | `/v1/dex/holders/trend/list` | 200 | 0 | 1 | 2026-12-03T04:33:54.917Z | [file](calls/353-v1-dex-holders-trend-list.json) |  |
| 354 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:55.073Z | [file](calls/354-v1-dex-liquidity-change-list.json) |  |
| 355 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:55.227Z | [file](calls/355-v1-dex-liquidity-change-list.json) |  |
| 356 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:55.353Z | [file](calls/356-v1-dex-liquidity-change-list.json) |  |
| 357 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:55.637Z | [file](calls/357-v1-dex-liquidity-change-list.json) |  |
| 358 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:55.817Z | [file](calls/358-v1-dex-liquidity-change-list.json) |  |
| 359 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:55.864Z | [file](calls/359-v1-dex-liquidity-change-list.json) |  |
| 360 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:56.172Z | [file](calls/360-v1-dex-liquidity-change-list.json) |  |
| 361 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:33:56.493Z | [file](calls/361-v1-dex-liquidity-change-list.json) |  |
| 362 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T04:33:56.962Z | [file](calls/362-v1-k-line-candles.json) |  |
| 363 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T04:33:57.123Z | [file](calls/363-v1-k-line-candles.json) |  |
| 364 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T04:33:57.211Z | [file](calls/364-v1-k-line-candles.json) |  |
| 365 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T04:33:57.383Z | [file](calls/365-v1-k-line-candles.json) |  |
| 366 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T04:33:57.758Z | [file](calls/366-v1-k-line-candles.json) |  |
| 367 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T04:33:58.019Z | [file](calls/367-v1-k-line-candles.json) |  |
| 368 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T04:33:58.068Z | [file](calls/368-v1-k-line-candles.json) |  |
| 369 | GET | `/v3/fear-and-greed/latest` | 200 | 0 | 1 | 2026-12-03T04:33:58.336Z | [file](calls/369-v3-fear-and-greed-latest.json) |  |
| 370 | GET | `/v1/altcoin-season-index/latest` | 200 | 0 | 1 | 2026-12-03T04:33:59.057Z | [file](calls/370-v1-altcoin-season-index-latest.json) |  |
| 371 | GET | `/v1/global-metrics/quotes/latest` | 200 | 0 | 1 | 2026-12-03T04:33:59.827Z | [file](calls/371-v1-global-metrics-quotes-latest.json) |  |
| 372 | GET | `/v3/cryptocurrency/quotes/latest` | 200 | 0 | 1 | 2026-12-03T04:34:00.114Z | [file](calls/372-v3-cryptocurrency-quotes-latest.json) |  |
| 373 | GET | `/v5/cryptocurrency/ohlcv/historical` | 200 | 0 | 1 | 2026-12-03T04:34:00.876Z | [file](calls/373-v5-cryptocurrency-ohlcv-historical.json) |  |
| 374 | GET | `/v4/dex/pairs/quotes/latest` | 200 | 0 | 1 | 2026-12-03T04:34:01.497Z | [file](calls/374-v4-dex-pairs-quotes-latest.json) |  |
| 375 | GET | `/v1/dex/token` | 200 | 0 | 1 | 2026-12-03T04:34:01.949Z | [file](calls/375-v1-dex-token.json) |  |
| 376 | POST | `/v1/dex/token/price/batch` | 200 | 0 | 1 | 2026-12-03T04:34:02.398Z | [file](calls/376-v1-dex-token-price-batch.json) |  |
| 377 | GET | `/v1/dex/holders/count` | 400 | 4002 | 0 | 2026-12-03T04:34:02.675Z | [file](calls/377-v1-dex-holders-count.json) | probe: holders/count with address instead of tokenAddress |
| 378 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T04:34:03.192Z | [file](calls/378-v1-dex-liquidity-change-list.json) | probe: liquidity-change with startTime and endTime |
| 379 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T04:34:04.386Z | [file](calls/379-v1-k-line-candles.json) | probe: candles for a DLMM pool address, no window |
| 380 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T04:34:04.859Z | [file](calls/380-v1-k-line-candles.json) | probe: candles with from and to |
| 381 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T04:34:05.370Z | [file](calls/381-v1-k-line-candles.json) | probe: candles with no window on an Ethereum pool |
| 382 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T04:34:06.121Z | [file](calls/382-v4-dex-spot-pairs-latest.json) | probe: spot pairs with aux=pool_created |
| 383 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T04:34:06.607Z | [file](calls/383-v1-dex-token-pools.json) | probe: token/pools with size=100 |
