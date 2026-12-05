# Roadmap

Tidewatch stays read-only. It never trades, never holds funds and never signs. Each step below keeps that rule, keeps a receipt behind every number and publishes results only from real runs.

## Shipped for this hackathon

- Radar of Meteora DLMM pools on the CMC DEX API, with fixed rules, a score inside each class and a receipt for every number.
- Live LP adds and removes from the CMC WebSocket, with exit, frenzy, band-break and repeat-LP alerts.
- REST, OpenAPI, llms.txt and a read-only MCP server with the same answers.
- An offline recorded session, a replay of the rules and an API feedback file with curl repros.

## Next 30 days

- **Prove or drop the thesis.** Run a forward scoreboard that records what each class did over the next 24 hours, until each class reaches the bar in [findings.md](findings.md) (10 samples and 5 tokens). Publish the result either way.
- **Alerts where LPs already are.** Send exit and band-break alerts to Telegram, through the bot Syra already runs.
- **A watchlist per visitor**, instead of one list shared by everyone.
- **Report back to CMC.** File the items in [API_FEEDBACK.md](API_FEEDBACK.md), starting with the missing pool address on LP events.
- **A Tidewatch skill** in the format of the CMC Agent Hub, so agents can call it next to CMC's own MCP.

## Next 60 days, with the API grant

- **More pools.** Orca Whirlpools and Raydium CLMM on Solana, then one EVM chain. The chain configs for BSC, Base and Ethereum are already in `src/config.ts`.
- **Band-break alerts tested on live kline frames**, not only on recorded ones.
- **Always-on hosting**, so the live feed never sleeps.
- **A paid x402 endpoint** on the Syra API for agents that want the ranking without running a server.

## Next 90 days

- **A pre-trade check for Syra's LP bot.** The bot asks the radar before it opens a position and skips frenzy and risk-blocked pools. The radar still only reads.
- **A backtest with fees and impermanent loss**, once CMC exposes the DLMM fee tier and bin step.
- **A monthly LP risk report** built from the scoreboard and the alert history.

## What it will not do

Place trades, hold keys, copy wallets or call any open, close, swap or withdraw tool. Not financial advice.
