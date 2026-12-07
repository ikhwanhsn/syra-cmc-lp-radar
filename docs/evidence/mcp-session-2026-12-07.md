# MCP session transcript

Recorded 2026-12-07T09:45:18Z against the live server `https://radar.syraa.fun/mcp` with a plain JSON-RPC client (Python urllib, no SDK). Read-only tools only. Raw JSON: [mcp-session-2026-12-07.json](mcp-session-2026-12-07.json).

Add the same server to Claude Code with:

```bash
claude mcp add --transport http tidewatch https://radar.syraa.fun/mcp
```

## initialize

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26", "capabilities": {}, "clientInfo": {"name": "transcript-script", "version": "1"}}}
```

Response (text part; receipts and structured data are in the raw JSON):

```
{"serverInfo": {"name": "tidewatch", "version": "0.1.0"}, "protocolVersion": "2025-03-26"}
```

## tools/list

Request:

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}
```

Response (text part; receipts and structured data are in the raw JSON):


- lp_radar_scan: Rank DEX pools by the cooled-runner heuristics, with frenzy and risk flags. Uses the latest scan; starts one if there is none.
- lp_pool_report: One pool: classification, each rule check with inputs, score, LP flow, repeat LPs, security and plan.
- lp_repeat_lps: Wallets that recently added liquidity in three or more tokens, from CMC liquidity events. Not a skill ranking.
- lp_market_regime: RISK_OFF, NEUTRAL or RISK_ON from five CMC market inputs. Affects plan text only.
- lp_plan: Informational band, hold window, exits and size note for one pool. Not a recommendation.
- lp_watch: Recent LP adds and removes and fired alerts for watched pools, with their source (live, polling or recorded).
- lp_receipts: The CMC calls behind the numbers: endpoint, params, status, credits, timestamp, hash. Pass ids, or get the latest.


## tools/call lp_radar_scan

Request:

```json
{"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "lp_radar_scan", "arguments": {"limit": 3}}}
```

Response (text part; receipts and structured data are in the raw JSON):

```
LIVE with a CMC key. Scan finished 2026-12-07T08:49:00.978Z.
COOLED_RUNNER CLAUDIA/wSOL (GvR6ZGhxFrh2MDdzX2wLtEhCwaFKZPCRE1e2Hn4gFhtr) score 77.5, liquidity $67,625, turnover 1.6x, repeat LPs 7, net LP flow -$158,320
WATCH QI/wSOL (57JmG2uos4wGFtBuerGS2azHEPBBnp8FJRgeLmnx8uXV) score 92, liquidity $38,753, turnover 1.7x, repeat LPs 11, net LP flow -$86,027
WATCH STONK/wSOL (zxTpi4BtaWX3mgdAPoezkMD1hxx8CdeCfrqXMWvSCLX) score 79.5, liquidity $455,801, turnover 2.6x, repeat LPs 7, net LP flow $312,146
```

## tools/call lp_market_regime

Request:

```json
{"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "lp_market_regime", "arguments": {}}}
```

Response (text part; receipts and structured data are in the raw JSON):

```
LIVE with a CMC key. RISK_OFF (-2). Fear and Greed 4.0, Altcoin season 57.0, Total market cap 24h 8.1, SOL 7d -12.5, SOL 30d -32.0
```

Note: the scan above was taken before the 24h net-outflow guard shipped. CLAUDIA/wSOL shows COOLED_RUNNER with a net LP flow of -$158,320; under the new rule a net outflow above 25% of liquidity keeps a pool in WATCH.
