# Demo script (90 to 110 s)

Record 1080p in OBS with the browser at 1920x1080. Real data only. Keep the UTC clock in the header visible. Read numbers from the screen; do not say one that is not shown.

| Time   | Screen                                                                                              | Say                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0-10   | Radar                                                                                               | "LPs chase the highest turnover pools. Syra LP Radar looks for pools that ran and cooled off." Then read the headline in `docs/findings.md`.                             |
| 10-40  | Radar: filter Cooled runner, then Frenzy. Click a turnover value.                                   | "Every number opens the CoinMarketCap call behind it: endpoint, time, credits, hash."                                                                                    |
| 40-70  | Pool detail: rule checks, plan. Then Live: an alert.                                                | "Rules are fixed. LP flow comes from CMC liquidity events." If the feed is not a live WebSocket, say "this is a recorded session" and keep the RECORDED label on screen. |
| 70-95  | Claude Code with the MCP server: "Which Solana DLMM pools look cooled right now and who is adding?" | "The same engine over MCP. No LLM decides anything."                                                                                                                     |
| 95-110 | Evidence, then Method                                                                               | "All calls and credits are here. These are heuristics on a small sample, not proven edges."                                                                              |
