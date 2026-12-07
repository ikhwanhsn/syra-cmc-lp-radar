import { usd } from './metric.js';
import type { Enrichment, RuleCheck, UniversePool, Verdict } from './types.js';

/**
 * Every threshold in the radar.
 *
 * Source: Syra SYR-22 research, 30 Nov 2026 (8,441 Meteora DLMM positions of 50 tracked LP
 * wallets): best outcomes had pool age 2.7 to 15 days, DLMM fee/TVL 1.9 to 8.5%/day, vol/TVL 1.2 to
 * 7.6, hourly vol 6 to 13%, 40 to 60% below pool high, 14 to 34 smart LPs; worst were < 2 days old
 * with fee/TVL 24 to 109%/day. Small sample (12 tokens), survivor-biased.
 *
 * These are heuristics, not proven edges.
 */
export const RULES = {
  suspectTurnover: 200,
  frenzy: { maxAgeHours: 24, turnover: 20, change24hPct: 100, taggedMaxAgeHours: 48 },
  thin: { turnover: 1, hourlyVolPct: 2 },
  risk: {
    safeLevels: ['safe', 'low', 'verified'],
    highRiskLevels: ['r', 'red', 'h', 'high', 'critical', 'danger'],
    largestRemovePct: 30,
  },
  cooled: {
    minAgeHours: 48,
    maxAgeHours: 21 * 24,
    minTurnover: 1.5,
    maxTurnover: 8,
    maxHourlyVolPct: 15,
    minDrawdownPct: 35,
    maxDrawdownPct: 70,
    minRepeatLps: 3,
    /** Repeat LPs do not excuse a pool that lost this much of its liquidity in 24h. */
    maxNetOutflowPct: 25,
  },
  repeatLp: { minTokens: 3, windowHours: 72, top: 50 },
  plan: { depthPct: 50, minHoldHours: 1, maxHoldHours: 24, maxPoolSharePct: 5 },
  weights: { turnover: 30, volatility: 20, drawdown: 15, lps: 20, holders: 10, safety: 5 },
} as const;

export const RULES_SOURCE =
  'Syra SYR-22 research, 30 Nov 2026: 8,441 Meteora DLMM positions of 50 tracked LP wallets. Small sample (12 tokens), survivor-biased. Heuristics, not proven edges.';

const fmt = (value: number | null, digits = 1) => (value === null ? 'unknown' : value.toFixed(digits));

function check(rule: string, passed: boolean | null, detail: string, receiptIds: string[]): RuleCheck {
  return { rule, passed, detail, receiptIds };
}

const between = (value: number | null, min: number, max: number): boolean | null =>
  value === null ? null : value >= min && value <= max;

/** First match wins: DATA_SUSPECT, RISK_BLOCK, FRENZY, TOO_THIN, COOLED_RUNNER, WATCH. */
export function classify(pool: UniversePool, e: Enrichment | null): Verdict {
  if (pool.suspect) {
    return {
      classification: 'DATA_SUSPECT',
      reasons: [pool.suspect],
      missing: [],
      checks: [check('data quality', false, pool.suspect, pool.receiptIds)],
    };
  }

  const turnover = pool.turnover.value;
  const age = e?.ageHours.value ?? null;
  const vol = e?.hourlyVol.value ?? null;
  const drawdown = e?.drawdown.value ?? null;
  const change = pool.change24h.value ?? e?.change24h.value ?? null;
  const changeReceipts = pool.change24h.value !== null ? pool.change24h.receiptIds : (e?.change24h.receiptIds ?? []);
  const flow = e?.flow ?? null;
  const repeat = e?.repeat ?? null;
  const heat = e?.tags.filter((tag) => tag === 'new' || tag === 'trending') ?? [];

  const risk: RuleCheck[] = [
    check(
      'security level is safe-like',
      e?.security.safeLike ?? null,
      `CMC level: ${e?.security.level ?? 'unknown'}`,
      e?.security.receiptIds ?? [],
    ),
    check(
      'no high-risk security hit',
      e && e.security.level !== null ? e.security.highRisk.length === 0 : null,
      e?.security.highRisk.length ? e.security.highRisk.join(', ') : 'none reported',
      e?.security.receiptIds ?? [],
    ),
    check(
      `largest single remove in 24h is at most ${RULES.risk.largestRemovePct}% of liquidity`,
      flow?.largestRemovePct == null ? null : flow.largestRemovePct <= RULES.risk.largestRemovePct,
      flow ? `${fmt(flow.largestRemovePct)}% (${usd(flow.largestRemoveUsd)})` : 'unknown',
      flow?.receiptIds ?? [],
    ),
  ];

  const frenzy: RuleCheck[] = [
    check(
      `pool is at least ${RULES.frenzy.maxAgeHours}h old`,
      age === null ? null : age >= RULES.frenzy.maxAgeHours,
      `age ${fmt(age)}h`,
      e?.ageHours.receiptIds ?? [],
    ),
    check(
      `turnover is at most ${RULES.frenzy.turnover}x per day`,
      turnover === null ? null : turnover <= RULES.frenzy.turnover,
      `${fmt(turnover)}x`,
      pool.turnover.receiptIds,
    ),
    check(
      `24h price change is at most +${RULES.frenzy.change24hPct}%`,
      change === null ? null : change <= RULES.frenzy.change24hPct,
      `${fmt(change)}%`,
      changeReceipts,
    ),
    check(
      `not on the new or trending list while under ${RULES.frenzy.taggedMaxAgeHours}h old`,
      heat.length === 0 ? true : age === null ? null : age >= RULES.frenzy.taggedMaxAgeHours,
      heat.length
        ? `tagged ${heat.join(', ')}`
        : e?.tagReceiptIds.length
          ? 'not tagged'
          : 'new and trending lists not available on this key; age and 24h change are still checked',
      e?.tagReceiptIds ?? [],
    ),
  ];

  const thin = turnover !== null && vol !== null && turnover < RULES.thin.turnover && vol < RULES.thin.hourlyVolPct;

  const c = RULES.cooled;
  const lpOk: boolean | null =
    repeat !== null && repeat.present >= c.minRepeatLps ? true : flow === null ? null : flow.netUsd >= 0;
  const cooled: RuleCheck[] = [
    check(
      `age ${c.minAgeHours}h to ${c.maxAgeHours / 24} days`,
      between(age, c.minAgeHours, c.maxAgeHours),
      `${fmt(age)}h`,
      e?.ageHours.receiptIds ?? [],
    ),
    check(
      `turnover ${c.minTurnover}x to ${c.maxTurnover}x`,
      between(turnover, c.minTurnover, c.maxTurnover),
      `${fmt(turnover)}x`,
      pool.turnover.receiptIds,
    ),
    check(
      `hourly volatility (48h) at most ${c.maxHourlyVolPct}%`,
      vol === null ? null : vol <= c.maxHourlyVolPct,
      `${fmt(vol)}%`,
      e?.hourlyVol.receiptIds ?? [],
    ),
    check(
      `${c.minDrawdownPct}% to ${c.maxDrawdownPct}% below the 14-day high`,
      between(drawdown, c.minDrawdownPct, c.maxDrawdownPct),
      `${fmt(drawdown)}%`,
      e?.drawdown.receiptIds ?? [],
    ),
    check(
      `at least ${c.minRepeatLps} repeat LPs, or 24h LP net flow not negative`,
      lpOk,
      `${repeat?.present ?? 'unknown'} repeat LPs, net flow ${flow ? usd(flow.netUsd) : 'unknown'}${flow && !flow.complete ? ` over ${fmt(flow.coverageHours)}h of history` : ''}`,
      [...(flow?.receiptIds ?? []), ...(repeat?.receiptIds ?? [])],
    ),
    check(
      `24h LP net outflow at most ${c.maxNetOutflowPct}% of liquidity`,
      flow === null ? null : flow.netOutflowPct === null ? flow.netUsd >= 0 : flow.netOutflowPct <= c.maxNetOutflowPct,
      flow
        ? `${flow.netOutflowPct === null ? 'share unknown' : `${fmt(flow.netOutflowPct)}%`} (adds ${usd(flow.addUsd)}, removes ${usd(flow.removeUsd)}${flow.sharedPools > 1 ? `, shared by ${flow.sharedPools} pools of this pair` : ''})`
        : 'unknown',
      flow?.receiptIds ?? [],
    ),
  ];

  const checks = [...risk, ...frenzy, ...cooled];
  const missing = checks.filter((item) => item.passed === null).map((item) => item.rule);
  const failed = (items: RuleCheck[]) =>
    items.filter((item) => item.passed === false).map((item) => `Not met: ${item.rule} (${item.detail})`);
  const result = (classification: Verdict['classification'], reasons: string[]): Verdict => ({
    classification,
    reasons,
    missing,
    checks,
  });

  if (failed(risk).length) return result('RISK_BLOCK', [...failed(risk), ...failed(frenzy)]);
  if (failed(frenzy).length) return result('FRENZY', failed(frenzy));
  if (thin) return result('TOO_THIN', [`turnover ${fmt(turnover)}x and hourly volatility ${fmt(vol)}%`]);
  // Unknown frenzy inputs must not be read as "calm".
  const frenzyKnown = frenzy.every((item) => item.passed === true);
  if (frenzyKnown && cooled.every((item) => item.passed === true)) {
    return result(
      'COOLED_RUNNER',
      cooled.map((item) => `${item.rule}: ${item.detail}`),
    );
  }
  return result('WATCH', failed(cooled));
}
