import { usd } from './metric.js';
import { RULES } from './rules.js';
import type { RadarRow, Regime } from './types.js';

export interface LpPlan {
  pool: string;
  eligible: boolean;
  headline: string;
  band: { shape: string; topUsd: number | null; bottomUsd: number | null; depthPct: number };
  hold: string;
  exits: string[];
  size: string;
  regimeNote: string;
  inputs: { name: string; value: string; receiptIds: string[] }[];
  receiptIds: string[];
  disclaimer: string;
}

const DISCLAIMER =
  'Information only, from heuristics on a small, survivor-biased sample. Not a recommendation to buy or to provide liquidity.';

export function buildPlan(row: RadarRow, regime: Regime | null): LpPlan {
  const { pool, enrichment: e, verdict } = row;
  const p = RULES.plan;
  const price = pool.priceUsd.value;
  const quote = pool.quote.symbol.replace(/^w(?=SOL$)/, '');
  const isCandidate = verdict.classification === 'COOLED_RUNNER';
  const bottom = price === null ? null : price * (1 - p.depthPct / 100);
  const liquidity = pool.liquidity.value;
  const maxSize = liquidity === null ? null : (liquidity * p.maxPoolSharePct) / 100;

  const inputs = [
    {
      name: 'Price',
      value: price === null ? 'unknown' : `$${price.toPrecision(5)}`,
      receiptIds: pool.priceUsd.receiptIds,
    },
    {
      name: 'Liquidity',
      value: liquidity === null ? 'unknown' : usd(liquidity),
      receiptIds: pool.liquidity.receiptIds,
    },
    {
      name: 'Turnover',
      value: pool.turnover.value === null ? 'unknown' : `${pool.turnover.value.toFixed(1)}x per day`,
      receiptIds: pool.turnover.receiptIds,
    },
    {
      name: 'Hourly volatility',
      value: e?.hourlyVol.value == null ? 'unknown' : `${e.hourlyVol.value.toFixed(1)}%`,
      receiptIds: e?.hourlyVol.receiptIds ?? [],
    },
    {
      name: 'Below 14-day high',
      value: e?.drawdown.value == null ? 'unknown' : `${e.drawdown.value.toFixed(0)}%`,
      receiptIds: e?.drawdown.receiptIds ?? [],
    },
    ...(regime
      ? [
          {
            name: 'Market regime',
            value: regime.regime,
            receiptIds: regime.inputs.flatMap((input) => input.metric.receiptIds),
          },
        ]
      : []),
  ];

  const regimeNote =
    regime?.regime === 'RISK_OFF'
      ? `Market regime is RISK_OFF: keep to ${quote}-only bands below price and use smaller sizes.`
      : regime && regime.regime !== 'UNKNOWN'
        ? `Market regime is ${regime.regime}. Thresholds do not change with the regime.`
        : 'Market regime is not available right now.';

  return {
    pool: pool.address,
    eligible: isCandidate,
    headline: isCandidate
      ? `${pool.name} matches the cooled-runner rules.`
      : `No plan: ${pool.name} is ${verdict.classification}. The band below is for reference only.`,
    band: {
      shape: `One-sided ${quote} band below the current price, about ${p.depthPct}% deep. Syra's sample had a median of 70 bins at bin step 100, roughly a 2x price span.`,
      topUsd: price,
      bottomUsd: bottom,
      depthPct: p.depthPct,
    },
    hold: `Hold ${p.minHoldHours} to ${p.maxHoldHours}h. Re-center when price leaves the top of the band.`,
    exits: [
      bottom === null
        ? 'Price breaks the band bottom: exit and do not hold the token.'
        : `Price breaks the band bottom at $${bottom.toPrecision(5)}: exit and do not hold the token.`,
      'An LP_EXODUS alert fires for this pool.',
      'The pool turns FRENZY or RISK_BLOCK.',
    ],
    size:
      maxSize === null
        ? `Keep one position at or under ${p.maxPoolSharePct}% of pool liquidity and small versus your total.`
        : `Keep one position at or under ${p.maxPoolSharePct}% of pool liquidity (${usd(maxSize)} here) and small versus your total.`,
    regimeNote,
    inputs,
    receiptIds: [...new Set(inputs.flatMap((input) => input.receiptIds))],
    disclaimer: DISCLAIMER,
  };
}

/** Plain-language exit guidance for a pool that is already on the watchlist. */
export function exitPlan(row: RadarRow): string {
  switch (row.verdict.classification) {
    case 'RISK_BLOCK':
      return `Consider leaving now. ${row.verdict.reasons[0] ?? 'A risk rule failed.'}`;
    case 'FRENZY':
      return `The pool is in a frenzy, where Syra's sample did worst. ${row.verdict.reasons[0] ?? ''}`.trim();
    case 'DATA_SUSPECT':
      return 'CMC data for this pool looks wrong. Check the pool on the DEX before you act.';
    case 'TOO_THIN':
      return 'Little trading, so little fee income. No urgent exit signal.';
    default: {
      const flow = row.enrichment?.flow;
      if (flow && flow.netOutflowPct !== null && flow.netOutflowPct > RULES.cooled.maxNetOutflowPct) {
        const window = flow.complete ? '24h' : `the ${flow.coverageHours.toFixed(1)}h of history CMC returned`;
        return `LPs pulled a net ${usd(-flow.netUsd)} in ${window} (${flow.netOutflowPct.toFixed(0)}% of liquidity). Watch depth closely and be ready to leave.`;
      }
      return 'No exit signal right now. Leave if price breaks your band bottom or an LP_EXODUS alert fires.';
    }
  }
}
