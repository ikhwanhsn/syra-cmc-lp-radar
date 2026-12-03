/**
 * Past-moment classification against the next 24h. Writes docs/findings.md and docs/findings.json.
 * --render rewrites findings.md from the saved samples, with no network.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createApp } from '../src/app.js';
import { getCandles, getLiquidityChanges, getTokenPools } from '../src/cmc/endpoints.js';
import { getChain, loadConfig, sameAddress } from '../src/config.js';
import { dedupe, dexOf, toEvents } from '../src/core/lpFlow.js';
import { replayToken, summarize, type ReplaySample } from '../src/core/replay.js';
import { fetchUniverse } from '../src/core/universe.js';

interface Run {
  at: string;
  mode: string;
  tried: number;
  skipped: string[];
  samples: ReplaySample[];
  receipts: object[];
}

async function collect(): Promise<Run> {
  const TOKENS = Number(process.env.REPLAY_TOKENS) || 60;
  const app = createApp(loadConfig());
  const { cmc } = app;
  const chain = getChain('solana');
  const now = cmc.clock();

  const universe = await fetchUniverse(cmc, chain, {
    dex: chain.defaultDex,
    count: 300,
    liquidityMin: 5_000,
    volumeMin: 10_000,
  });
  const byToken = new Map<string, (typeof universe.pools)[number]>();
  for (const pool of universe.pools) {
    if (pool.kind !== 'RUNNER' || pool.suspect || (pool.liquidity.value ?? 0) < 5_000) continue;
    const known = byToken.get(pool.target.address);
    if (!known || (known.liquidity.value ?? 0) < (pool.liquidity.value ?? 0)) byToken.set(pool.target.address, pool);
  }
  const candidates = [...byToken.values()].slice(0, TOKENS);
  const samples: ReplaySample[] = [];
  const skipped: string[] = [];
  const receipts: string[] = [];

  for (const [index, pool] of candidates.entries()) {
    const token = pool.target.address;
    process.stderr.write(`\r${index + 1}/${candidates.length}   `);
    try {
      const pools = await getTokenPools(cmc, chain, token);
      const createdAt = pools.data.data.find((row) => sameAddress(row.addr, pool.address))?.pubAt;
      if (!createdAt) {
        skipped.push(`${pool.target.symbol}: no pubAt for the pool`);
        continue;
      }
      const candles = await getCandles(cmc, chain, {
        address: token,
        interval: '1h',
        limit: cmc.keyed ? 720 : 336,
        ...(cmc.keyed ? { from: now - 28 * 86_400_000, to: now } : {}),
      });
      const changes = await getLiquidityChanges(cmc, chain, {
        token,
        limit: 100,
        minVolume: 100,
        ...(cmc.keyed ? { startTime: now - 15 * 86_400_000, endTime: now } : {}),
      });
      const rows = changes.data.data.lcs;
      receipts.push(pools.receipt.id, candles.receipt.id, changes.receipt.id);
      samples.push(
        ...replayToken(
          {
            token: pool.target.symbol,
            createdAt,
            candles: candles.data.data,
            events: dedupe(toEvents(rows, token, dexOf(chain, chain.defaultDex), changes.receipt.id)),
            oldestEvent: rows.length < 100 ? null : (rows.at(-1)?.ts ?? null),
            eventsKnown: true,
          },
          now,
        ),
      );
    } catch (error) {
      skipped.push(`${pool.target.symbol}: ${(error as Error).message}`);
    }
  }
  cmc.budget.save();
  return {
    at: new Date(now).toISOString(),
    mode: cmc.keyed ? 'keyed' : 'keyless',
    tried: candidates.length,
    skipped,
    samples,
    receipts: cmc.receipts
      .pick(receipts)
      .map((r) => ({ id: r.id, endpoint: r.endpoint, params: r.params, fetchedAt: r.fetchedAt, sha256: r.sha256 })),
  };
}

const run = process.argv.includes('--render')
  ? (JSON.parse(readFileSync('docs/findings.json', 'utf8')) as Run)
  : await collect();
const { samples, skipped } = run;
const keyed = run.mode === 'keyed';
const withSamples = new Set(samples.map((sample) => sample.token)).size;

const classes = (['COOLED_LIKE', 'FRENZY_LIKE', 'OTHER'] as const).map((cls) => summarize(samples, cls));
const [cooled, frenzy] = classes as [(typeof classes)[0], (typeof classes)[0]];
const n = (value: number | null, digits = 1) => (value === null ? 'n/a' : value.toFixed(digits));
const enough = [cooled, frenzy].every((row) => row.samples >= 10 && row.tokens >= 5);
const sizes = `frenzy-like ${n(frenzy.maxDrawdown)}%, ${frenzy.samples} samples, ${frenzy.tokens} tokens; cooled-like ${n(cooled.maxDrawdown)}%, ${cooled.samples} samples, ${cooled.tokens} tokens`;
const separated = enough && (frenzy.maxDrawdown ?? 0) > (cooled.maxDrawdown ?? 0) * 1.25;
const opposite = enough && (cooled.maxDrawdown ?? 0) > (frenzy.maxDrawdown ?? 0) * 1.25;
const finding1 = !enough
  ? `Inconclusive: a 14-day replay of ${run.tried} tokens is too small to compare the classes (median next-24h drawdown: ${sizes}; we require 10 samples and 5 tokens each).`
  : separated
    ? `In a 14-day replay, median next-24h drawdown: ${sizes}.`
    : `Null result: the replay did not separate the classes ${opposite ? 'in the expected direction ' : ''}on next-24h drawdown (${sizes}).`;
const finding2 =
  cooled.samples && frenzy.samples
    ? `Next-24h volume was ${n(frenzy.volumeKept, 2)}x the prior day after frenzy-like moments and ${n(cooled.volumeKept, 2)}x after cooled-like ones (medians${enough ? '' : ', same small samples'}).`
    : 'Volume follow-through could not be compared: one class has no samples.';
const coverage = { ok: 0, negative: 0, unknown: 0 };
for (const sample of samples) coverage[sample.lpFlow] += 1;

const doc = `# Replay findings

Run: ${run.at}, mode ${run.mode}, generated by \`scripts/replay.ts\`. Do not edit by hand.

**Finding 1.** ${finding1}

**Finding 2.** ${finding2}

| Class | Samples | Tokens | Median max drawdown, next 24h | Same, median of token medians | Median hourly vol, next 24h | Median close-to-close | Median volume vs prior 24h | Fell 50% or more |
|---|---|---|---|---|---|---|---|---|
${classes.map((row) => `| ${row.cls} | ${row.samples} | ${row.tokens} | ${n(row.maxDrawdown)}% | ${n(row.tokenDrawdown)}% | ${n(row.vol)}% | ${n(row.move)}% | ${n(row.volumeKept, 2)}x | ${row.brokeHalf} |`).join('\n')}

## How it works

- Each token is sampled once a day over the last 14 days. A sample only uses candles that closed before it, then looks at the next 24h.
- COOLED_LIKE: pool age 48h to 21 days, hourly volatility at most 15%, 35% to 70% below the trailing 14-day highest close, and LP net flow not negative where known.
- FRENZY_LIKE: pool under 24h old, or up more than 100% in 24h.
- Drawdowns use hourly closes, because CMC token candles contain bad wicks (see API_FEEDBACK.md).

## Caveats

- **This is not LP profit and loss.** There is no fee data, no bin-level simulation and no impermanent loss.
- **Not the full rule.** Past liquidity is not available, so turnover is left out; using today's value would be look-ahead. Security and repeat LPs are also left out.
- LP flow before the sample was known for ${coverage.ok + coverage.negative} of ${samples.length} samples (${coverage.negative} negative). It was never used for frenzy-like samples.${keyed ? '' : ' Keyless returns only the latest events, so most are unknown.'}
- ${keyed ? 'Trailing highs may be shorter than 14 days for young tokens.' : 'Trailing highs are shorter than 14 days for older samples, because keyless returns only the last 336 hourly candles. This makes cooled-like harder to reach early in the window.'}
- Survivorship: tokens come from today's most traded pools. Tokens that died are missing.
- Samples of one token on consecutive days are not independent. Candles are per token, not per pool.
- The rule for enough data counts tokens as well as samples. The token minimum was added after the first run, because the samples of one token are not independent.
- COOLED_LIKE requires low hourly volatility, so a smaller next-day drop is partly expected by construction.
- ${run.tried} tokens tried, ${withSamples} with samples, ${skipped.length} skipped with an error, ${run.tried - withSamples - skipped.length} with too little candle history.

${skipped.length ? `## Skipped\n\n${skipped.map((item) => `- ${item}`).join('\n')}\n` : ''}`;
writeFileSync('docs/findings.md', doc);
writeFileSync('docs/findings.json', JSON.stringify({ ...run, finding1, finding2, classes }, null, 1));
console.log(`\n${finding1}\n${finding2}`);
process.exit(0);
