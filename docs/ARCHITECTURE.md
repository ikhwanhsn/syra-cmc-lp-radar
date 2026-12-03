# Architecture

| Folder                                | Job                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/cmc`                             | Typed client. One path for every call: cache, limiter, retry, budget, receipt. Live and recorded transports. WebSocket client. |
| `src/core`                            | Pure rules, score, plan, repeat LPs, regime, replay. `radar.ts` runs the scan.                                                 |
| `src/live`                            | WebSocket or polling, alert engine, watchlist, SSE hub.                                                                        |
| `src/server`, `src/mcp`, `src/cli.ts` | Three thin faces on `src/views.ts`, so they always agree.                                                                      |
| `src/syra`                            | Optional modules, off by default.                                                                                              |
| `web`                                 | Web UI (React API, Preact runtime). It only talks to this server.                                                              |

## Choices

- **Receipts.** Each metric holds the ids of the CMC calls it came from. Responses resolve those ids into `receipts[]`.
- **Recorded mode** swaps the transport and nothing else. The clock is frozen at the recording time, so ages and windows stay true. A call that was not recorded fails; nothing is made up.
- **Missing is not zero.** An unknown input is null, blocks COOLED_RUNNER and scores 0. The UI shows why.
- **Budget.** Per-UTC-day caps for REST and WebSocket. Optional calls stop at the cap; essential ones stop at 110%.
- **Secrets.** The key is read in `src/config.ts` and sent only as a CMC header or WebSocket auth. It is redacted from errors, receipts and transcripts.
- **No passthrough.** REST and MCP return derived results, plus a short excerpt of each response in its receipt.

## A keyed scan

1. Universe: up to 300 pools from `spot-pairs/latest`; the configured minimums are applied again locally.
2. Shortlist: 40 pools keyed, 10 keyless.
3. Per token: pools, candles, LP events, security, holders, and holder trend with a Startup key.
4. Repeat LPs across all events, then rules and score per pool.

## Deployment

The process is stateful (stream, timers, SSE), so use a long-running server. `render.yaml` uses the free plan, which sleeps when idle and rescans on waking; a paid instance avoids that. Serverless hosts such as Vercel could only serve the recorded or polling views and are not supported. `data/` holds the usage counter and watchlist; without a disk they reset on each deploy, restart or wake, including the daily credit counter.

## Speed

- **Scan:** the limiter follows the plan's own per-minute limit (80% of it) and may spend the minute in one burst. Background scans leave a tenth of it free, and page requests go first.
- **Reads:** regime and token data are served from memory and refreshed behind the reader. Receipts keep their real `fetchedAt`.
- **Network:** scan-based answers carry an ETag per version, so a repeat poll costs a 304. The UI asks for compact receipts (`receipts=compact`) and loads the full proof from `/api/receipts` on click.
- **Page:** hashed assets are cached for good, data requests start before the script loads, and Preact stands in for React in the bundle.
- **Deploys:** `/api/health` answers 503 until the first keyed scan is ready (120 s at most), so the old instance keeps serving.
