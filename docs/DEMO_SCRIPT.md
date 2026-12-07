# Demo script (90 to 110 s)

Record 1080p (OBS, browser at 1920x1080) on https://radar.syraa.fun. Real data only. Keep the UTC clock in the header visible. Read numbers from the screen; never say one that is not shown. Before you start, open `/api/health` and check `mode: keyed` and `degraded: null`.

| Time   | Screen                                                                                            | Say                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0-12   | Landing (`#/`): hero, then the dated headline under the stats                                     | "LPs chase the hottest Meteora pools and get caught in the dump. Tidewatch reads the tide first." Read the headline sentence as shown, with its UTC time. |
| 12-30  | Landing: scroll to "What this scan kept out of your way", select one box                          | "Protection first. Same rules for every pool: bad data, risky tokens or a big LP exit, frenzies, dead pools."                                             |
| 30-55  | Radar (`#/radar`): first row, then click one underlined number                                    | "What is left is ranked inside its class. Every number opens the CoinMarketCap call behind it: endpoint, params, credits, SHA-256 of the response."       |
| 55-72  | Pool page: rule checks, LP flow, plan and "When to leave". Then Live: LP adds and removes         | "Rules are fixed and shown. LP flow comes from CMC liquidity events and the CMC WebSocket. If LPs pull out, the page says so."                            |
| 72-90  | Terminal: `claude mcp add --transport http tidewatch https://radar.syraa.fun/mcp`, ask a question | "Same engine over MCP for agents. No LLM decides anything, and none of the tools can move funds."                                                         |
| 90-105 | Landing "What is proven, and what is not yet", then Judge tour (`#/judge`)                        | "We tested the cooled-runner idea on a replay. It is not proven yet, and the page says so. Judges can verify all of this in 60 seconds at /judge."        |

## Notes

- Token names are free text. Slurs are masked in the app, but check the top rows before recording anyway.
- If the WebSocket is not live at recording time, say "recorded session" and keep the RECORDED label on screen.
- A real MCP session against the live server is saved in `docs/evidence/mcp-session-2026-12-07.md`.
- The CMC meme-coin list returns HTTP 403 on our plan. It only adds a context tag, and the Method page says so.
