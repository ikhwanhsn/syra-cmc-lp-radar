# CMC evidence run, 2026-12-03T03:44:36.229Z

- Mode: keyless. Finished 2026-12-03T03:53:36.123Z.
- Calls saved: 149. credit_count total: 202 (reported by CMC on keyless calls, not billed).
- One scan: 171 calls, credit_count 192, 24 pools enriched at most.
- WebSocket: Not captured: no CMC key was set.
- Retried 429 answers are not saved. Credit counter today: 0.0 billed, 354 reported keyless.
- Universe: 200 pools; 1 with zero liquidity; 24 above 200x volume/liquidity; 59 below the liquidity_min that was sent; created_at null on 200.

## Per endpoint

| Endpoint | Calls | HTTP 200 | credit_count |
|---|---|---|---|
| `GET /v1/dex/platform/list` | 1 | 1 | 1 |
| `GET /v4/dex/spot-pairs/latest` | 4 | 4 | 4 |
| `GET /v1/dex/security/detail` | 22 | 22 | 22 |
| `GET /v1/dex/holders/count` | 23 | 22 | 22 |
| `GET /v1/dex/token/pools` | 23 | 23 | 23 |
| `GET /v1/k-line/candles` | 25 | 24 | 80 |
| `GET /v1/dex/liquidity-change/list` | 45 | 44 | 44 |
| `GET /v3/fear-and-greed/latest` | 1 | 1 | 1 |
| `GET /v1/altcoin-season-index/latest` | 1 | 1 | 1 |
| `GET /v1/global-metrics/quotes/latest` | 1 | 1 | 1 |
| `GET /v3/cryptocurrency/quotes/latest` | 1 | 1 | 1 |
| `GET /v4/dex/pairs/quotes/latest` | 1 | 1 | 1 |
| `GET /v1/dex/token` | 1 | 1 | 1 |

## Every call

| # | Method | Endpoint | HTTP | error_code | credit_count | Fetched (UTC) | File | Note |
|---|---|---|---|---|---|---|---|---|
| 1 | GET | `/v1/dex/platform/list` | 200 | 0 | 1 | 2026-12-03T03:44:36.583Z | [file](calls/001-v1-dex-platform-list.json) |  |
| 2 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T03:44:39.943Z | [file](calls/002-v4-dex-spot-pairs-latest.json) |  |
| 3 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T03:44:42.458Z | [file](calls/003-v4-dex-spot-pairs-latest.json) |  |
| 4 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T03:44:43.290Z | [file](calls/004-v4-dex-spot-pairs-latest.json) |  |
| 5 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:45:02.315Z | [file](calls/005-v1-dex-security-detail.json) |  |
| 6 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:45:04.451Z | [file](calls/006-v1-dex-holders-count.json) |  |
| 7 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:45:06.717Z | [file](calls/007-v1-dex-token-pools.json) |  |
| 8 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:45:09.308Z | [file](calls/008-v1-k-line-candles.json) |  |
| 9 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:45:11.637Z | [file](calls/009-v1-dex-liquidity-change-list.json) |  |
| 10 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:45:13.762Z | [file](calls/010-v1-dex-security-detail.json) |  |
| 11 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:45:15.525Z | [file](calls/011-v1-dex-holders-count.json) |  |
| 12 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:45:18.184Z | [file](calls/012-v1-dex-token-pools.json) |  |
| 13 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:45:20.883Z | [file](calls/013-v1-k-line-candles.json) |  |
| 14 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:45:22.669Z | [file](calls/014-v1-dex-liquidity-change-list.json) |  |
| 15 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:46:03.886Z | [file](calls/015-v1-dex-token-pools.json) |  |
| 16 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:46:06.006Z | [file](calls/016-v1-k-line-candles.json) |  |
| 17 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:46:07.986Z | [file](calls/017-v1-dex-liquidity-change-list.json) |  |
| 18 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:46:10.094Z | [file](calls/018-v1-dex-security-detail.json) |  |
| 19 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:46:12.858Z | [file](calls/019-v1-dex-holders-count.json) |  |
| 20 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:46:15.100Z | [file](calls/020-v1-dex-token-pools.json) |  |
| 21 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T03:46:17.196Z | [file](calls/021-v1-k-line-candles.json) |  |
| 22 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:46:19.837Z | [file](calls/022-v1-dex-liquidity-change-list.json) |  |
| 23 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:46:21.676Z | [file](calls/023-v1-dex-liquidity-change-list.json) |  |
| 24 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:46:23.887Z | [file](calls/024-v1-dex-liquidity-change-list.json) |  |
| 25 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:46:25.584Z | [file](calls/025-v1-dex-security-detail.json) |  |
| 26 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:46:27.712Z | [file](calls/026-v1-dex-holders-count.json) |  |
| 27 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:46:30.011Z | [file](calls/027-v1-dex-token-pools.json) |  |
| 28 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:46:32.502Z | [file](calls/028-v1-k-line-candles.json) |  |
| 29 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:46:34.513Z | [file](calls/029-v1-dex-liquidity-change-list.json) |  |
| 30 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:46:36.498Z | [file](calls/030-v1-dex-security-detail.json) |  |
| 31 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:46:38.735Z | [file](calls/031-v1-dex-holders-count.json) |  |
| 32 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:46:41.119Z | [file](calls/032-v1-dex-liquidity-change-list.json) |  |
| 33 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:46:44.047Z | [file](calls/033-v1-dex-liquidity-change-list.json) |  |
| 34 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:47:02.053Z | [file](calls/034-v1-dex-security-detail.json) |  |
| 35 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:47:04.083Z | [file](calls/035-v1-dex-holders-count.json) |  |
| 36 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:47:06.265Z | [file](calls/036-v1-dex-token-pools.json) |  |
| 37 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:47:08.589Z | [file](calls/037-v1-k-line-candles.json) |  |
| 38 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:47:11.504Z | [file](calls/038-v1-dex-liquidity-change-list.json) |  |
| 39 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:47:13.314Z | [file](calls/039-v1-dex-security-detail.json) |  |
| 40 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:47:15.521Z | [file](calls/040-v1-dex-holders-count.json) |  |
| 41 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:47:17.840Z | [file](calls/041-v1-dex-liquidity-change-list.json) |  |
| 42 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:47:20.108Z | [file](calls/042-v1-dex-token-pools.json) |  |
| 43 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:47:22.083Z | [file](calls/043-v1-k-line-candles.json) |  |
| 44 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:47:24.386Z | [file](calls/044-v1-dex-liquidity-change-list.json) |  |
| 45 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:47:26.490Z | [file](calls/045-v1-dex-security-detail.json) |  |
| 46 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:47:28.733Z | [file](calls/046-v1-dex-holders-count.json) |  |
| 47 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:47:30.983Z | [file](calls/047-v1-dex-token-pools.json) |  |
| 48 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:47:33.624Z | [file](calls/048-v1-k-line-candles.json) |  |
| 49 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:47:34.964Z | [file](calls/049-v1-dex-liquidity-change-list.json) |  |
| 50 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:47:37.519Z | [file](calls/050-v1-dex-security-detail.json) |  |
| 51 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:47:39.258Z | [file](calls/051-v1-dex-holders-count.json) |  |
| 52 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:47:41.573Z | [file](calls/052-v1-dex-token-pools.json) |  |
| 53 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:47:44.549Z | [file](calls/053-v1-k-line-candles.json) |  |
| 54 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:47:46.453Z | [file](calls/054-v1-dex-liquidity-change-list.json) |  |
| 55 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:48:04.828Z | [file](calls/055-v1-dex-liquidity-change-list.json) |  |
| 56 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:48:06.882Z | [file](calls/056-v1-dex-security-detail.json) |  |
| 57 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:48:09.566Z | [file](calls/057-v1-dex-holders-count.json) |  |
| 58 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:48:11.492Z | [file](calls/058-v1-dex-liquidity-change-list.json) |  |
| 59 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:48:14.062Z | [file](calls/059-v1-dex-liquidity-change-list.json) |  |
| 60 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:48:16.294Z | [file](calls/060-v1-dex-liquidity-change-list.json) |  |
| 61 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:48:18.442Z | [file](calls/061-v1-dex-liquidity-change-list.json) |  |
| 62 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:48:20.203Z | [file](calls/062-v1-dex-token-pools.json) |  |
| 63 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:48:23.292Z | [file](calls/063-v1-k-line-candles.json) |  |
| 64 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:48:24.624Z | [file](calls/064-v1-dex-liquidity-change-list.json) |  |
| 65 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:48:26.827Z | [file](calls/065-v1-dex-token-pools.json) |  |
| 66 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:48:29.781Z | [file](calls/066-v1-k-line-candles.json) |  |
| 67 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:48:31.651Z | [file](calls/067-v1-dex-liquidity-change-list.json) |  |
| 68 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:48:33.321Z | [file](calls/068-v1-dex-security-detail.json) |  |
| 69 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:48:35.513Z | [file](calls/069-v1-dex-holders-count.json) |  |
| 70 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:49:05.165Z | [file](calls/070-v1-dex-token-pools.json) |  |
| 71 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:49:07.325Z | [file](calls/071-v1-k-line-candles.json) |  |
| 72 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:49:09.392Z | [file](calls/072-v1-dex-liquidity-change-list.json) |  |
| 73 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:49:11.478Z | [file](calls/073-v1-dex-security-detail.json) |  |
| 74 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:49:13.686Z | [file](calls/074-v1-dex-holders-count.json) |  |
| 75 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:49:16.153Z | [file](calls/075-v1-dex-token-pools.json) |  |
| 76 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:49:18.316Z | [file](calls/076-v1-k-line-candles.json) |  |
| 77 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:49:20.461Z | [file](calls/077-v1-dex-liquidity-change-list.json) |  |
| 78 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:49:22.954Z | [file](calls/078-v1-dex-security-detail.json) |  |
| 79 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:49:25.163Z | [file](calls/079-v1-dex-holders-count.json) |  |
| 80 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:49:26.985Z | [file](calls/080-v1-dex-token-pools.json) |  |
| 81 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:49:29.517Z | [file](calls/081-v1-k-line-candles.json) |  |
| 82 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:49:31.827Z | [file](calls/082-v1-dex-liquidity-change-list.json) |  |
| 83 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:49:33.472Z | [file](calls/083-v1-dex-security-detail.json) |  |
| 84 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:49:35.688Z | [file](calls/084-v1-dex-holders-count.json) |  |
| 85 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:49:38.525Z | [file](calls/085-v1-dex-liquidity-change-list.json) |  |
| 86 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:49:40.620Z | [file](calls/086-v1-dex-token-pools.json) |  |
| 87 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:50:03.317Z | [file](calls/087-v1-dex-security-detail.json) |  |
| 88 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:50:05.202Z | [file](calls/088-v1-dex-holders-count.json) |  |
| 89 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:50:07.623Z | [file](calls/089-v1-dex-liquidity-change-list.json) |  |
| 90 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:50:09.573Z | [file](calls/090-v1-dex-liquidity-change-list.json) |  |
| 91 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:50:11.812Z | [file](calls/091-v1-dex-liquidity-change-list.json) |  |
| 92 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:50:13.949Z | [file](calls/092-v1-dex-token-pools.json) |  |
| 93 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:50:16.346Z | [file](calls/093-v1-k-line-candles.json) |  |
| 94 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:50:18.383Z | [file](calls/094-v1-dex-liquidity-change-list.json) |  |
| 95 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:50:20.530Z | [file](calls/095-v1-dex-security-detail.json) |  |
| 96 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:50:22.712Z | [file](calls/096-v1-dex-holders-count.json) |  |
| 97 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:50:25.811Z | [file](calls/097-v1-k-line-candles.json) |  |
| 98 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:50:27.176Z | [file](calls/098-v1-dex-liquidity-change-list.json) |  |
| 99 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:50:29.397Z | [file](calls/099-v1-dex-token-pools.json) |  |
| 100 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:50:32.344Z | [file](calls/100-v1-k-line-candles.json) |  |
| 101 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:51:01.449Z | [file](calls/101-v1-dex-liquidity-change-list.json) |  |
| 102 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:51:03.534Z | [file](calls/102-v1-dex-security-detail.json) |  |
| 103 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:51:05.723Z | [file](calls/103-v1-dex-holders-count.json) |  |
| 104 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:51:07.954Z | [file](calls/104-v1-dex-token-pools.json) |  |
| 105 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:51:10.370Z | [file](calls/105-v1-k-line-candles.json) |  |
| 106 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:51:12.522Z | [file](calls/106-v1-dex-liquidity-change-list.json) |  |
| 107 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:51:14.492Z | [file](calls/107-v1-dex-security-detail.json) |  |
| 108 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:51:17.165Z | [file](calls/108-v1-dex-holders-count.json) |  |
| 109 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:51:19.009Z | [file](calls/109-v1-dex-liquidity-change-list.json) |  |
| 110 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:51:21.829Z | [file](calls/110-v1-dex-liquidity-change-list.json) |  |
| 111 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:51:23.847Z | [file](calls/111-v1-dex-liquidity-change-list.json) |  |
| 112 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:51:26.014Z | [file](calls/112-v1-dex-security-detail.json) |  |
| 113 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:51:28.185Z | [file](calls/113-v1-dex-holders-count.json) |  |
| 114 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:51:30.388Z | [file](calls/114-v1-dex-token-pools.json) |  |
| 115 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:51:33.022Z | [file](calls/115-v1-k-line-candles.json) |  |
| 116 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:51:34.398Z | [file](calls/116-v1-dex-liquidity-change-list.json) |  |
| 117 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:51:37.223Z | [file](calls/117-v1-dex-liquidity-change-list.json) |  |
| 118 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:52:00.885Z | [file](calls/118-v1-dex-holders-count.json) |  |
| 119 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:52:02.761Z | [file](calls/119-v1-dex-token-pools.json) |  |
| 120 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T03:52:04.976Z | [file](calls/120-v1-k-line-candles.json) |  |
| 121 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:52:07.024Z | [file](calls/121-v1-dex-liquidity-change-list.json) |  |
| 122 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:52:09.621Z | [file](calls/122-v1-dex-security-detail.json) |  |
| 123 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:52:11.354Z | [file](calls/123-v1-dex-holders-count.json) |  |
| 124 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:52:14.152Z | [file](calls/124-v1-dex-liquidity-change-list.json) |  |
| 125 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:52:16.251Z | [file](calls/125-v1-dex-token-pools.json) |  |
| 126 | GET | `/v1/k-line/candles` | 200 | 0 | 4 | 2026-12-03T03:52:18.805Z | [file](calls/126-v1-k-line-candles.json) |  |
| 127 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:52:20.535Z | [file](calls/127-v1-dex-liquidity-change-list.json) |  |
| 128 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:52:22.357Z | [file](calls/128-v1-dex-security-detail.json) |  |
| 129 | GET | `/v1/dex/holders/count` | 200 | 0 | 1 | 2026-12-03T03:52:24.626Z | [file](calls/129-v1-dex-holders-count.json) |  |
| 130 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:52:26.781Z | [file](calls/130-v1-dex-token-pools.json) |  |
| 131 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T03:52:29.441Z | [file](calls/131-v1-k-line-candles.json) |  |
| 132 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:52:31.746Z | [file](calls/132-v1-dex-liquidity-change-list.json) |  |
| 133 | GET | `/v1/dex/security/detail` | 200 | 0 | 1 | 2026-12-03T03:52:33.844Z | [file](calls/133-v1-dex-security-detail.json) |  |
| 134 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:53:02.995Z | [file](calls/134-v1-dex-liquidity-change-list.json) |  |
| 135 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:53:05.116Z | [file](calls/135-v1-dex-liquidity-change-list.json) |  |
| 136 | GET | `/v1/dex/liquidity-change/list` | 200 | 0 | 1 | 2026-12-03T03:53:07.327Z | [file](calls/136-v1-dex-liquidity-change-list.json) |  |
| 137 | GET | `/v3/fear-and-greed/latest` | 200 | 0 | 1 | 2026-12-03T03:53:09.281Z | [file](calls/137-v3-fear-and-greed-latest.json) |  |
| 138 | GET | `/v1/altcoin-season-index/latest` | 200 | 0 | 1 | 2026-12-03T03:53:11.503Z | [file](calls/138-v1-altcoin-season-index-latest.json) |  |
| 139 | GET | `/v1/global-metrics/quotes/latest` | 200 | 0 | 1 | 2026-12-03T03:53:14.174Z | [file](calls/139-v1-global-metrics-quotes-latest.json) |  |
| 140 | GET | `/v3/cryptocurrency/quotes/latest` | 200 | 0 | 1 | 2026-12-03T03:53:16.340Z | [file](calls/140-v3-cryptocurrency-quotes-latest.json) |  |
| 141 | GET | `/v4/dex/pairs/quotes/latest` | 200 | 0 | 1 | 2026-12-03T03:53:18.889Z | [file](calls/141-v4-dex-pairs-quotes-latest.json) |  |
| 142 | GET | `/v1/dex/token` | 200 | 0 | 1 | 2026-12-03T03:53:20.456Z | [file](calls/142-v1-dex-token.json) |  |
| 143 | GET | `/v1/dex/holders/count` | 400 | 4002 | 0 | 2026-12-03T03:53:22.931Z | [file](calls/143-v1-dex-holders-count.json) | probe: holders/count with address instead of tokenAddress |
| 144 | GET | `/v1/dex/liquidity-change/list` | 403 | 1013 | 0 | 2026-12-03T03:53:25.127Z | [file](calls/144-v1-dex-liquidity-change-list.json) | probe: liquidity-change with startTime and endTime |
| 145 | GET | `/v1/k-line/candles` | 200 | 0 | 0 | 2026-12-03T03:53:27.122Z | [file](calls/145-v1-k-line-candles.json) | probe: candles for a DLMM pool address, no window |
| 146 | GET | `/v1/k-line/candles` | 403 | 1013 | 0 | 2026-12-03T03:53:29.533Z | [file](calls/146-v1-k-line-candles.json) | probe: candles with from and to |
| 147 | GET | `/v1/k-line/candles` | 200 | 0 | 1 | 2026-12-03T03:53:32.020Z | [file](calls/147-v1-k-line-candles.json) | probe: candles with no window on an Ethereum pool |
| 148 | GET | `/v4/dex/spot-pairs/latest` | 200 | 0 | 1 | 2026-12-03T03:53:34.550Z | [file](calls/148-v4-dex-spot-pairs-latest.json) | probe: spot pairs with aux=pool_created |
| 149 | GET | `/v1/dex/token/pools` | 200 | 0 | 1 | 2026-12-03T03:53:36.123Z | [file](calls/149-v1-dex-token-pools.json) | probe: token/pools with size=100 |
