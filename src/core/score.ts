import { RULES } from './rules.js';
import type { Enrichment, Score, ScorePart, UniversePool } from './types.js';

/** 1 inside [lo, hi], falling linearly to 0 at `floor` below and `ceil` above. */
export function band(value: number, floor: number, lo: number, hi: number, ceil: number): number {
  if (value >= lo && value <= hi) return 1;
  if (value <= floor || value >= ceil) return 0;
  return value < lo ? (value - floor) / (lo - floor) : (ceil - value) / (ceil - hi);
}

/** 0 to 100. Inputs that are missing score 0 and are named in the detail. */
export function scorePool(pool: UniversePool, e: Enrichment): Score {
  const w = RULES.weights;
  const c = RULES.cooled;
  const parts: ScorePart[] = [];
  const add = (name: string, share: number | null, max: number, detail: string) =>
    parts.push({
      name,
      max,
      points: share === null ? 0 : Math.round(share * max * 10) / 10,
      detail: share === null ? `${detail} (missing, scored 0)` : detail,
    });

  const turnover = pool.turnover.value;
  add(
    'Turnover in band',
    turnover === null ? null : band(turnover, 0, c.minTurnover, c.maxTurnover, RULES.frenzy.turnover),
    w.turnover,
    `${turnover?.toFixed(1) ?? 'unknown'}x per day`,
  );

  const vol = e.hourlyVol.value;
  add(
    'Hourly volatility in band',
    vol === null ? null : band(vol, RULES.thin.hourlyVolPct, 6, 13, 25),
    w.volatility,
    `${vol?.toFixed(1) ?? 'unknown'}%`,
  );

  const drawdown = e.drawdown.value;
  add(
    'Cooled from the 14-day high',
    drawdown === null ? null : band(drawdown, 10, 40, 60, 90),
    w.drawdown,
    `${drawdown?.toFixed(0) ?? 'unknown'}% below`,
  );

  const presence = e.repeat ? Math.min(e.repeat.present / 5, 1) : 0;
  const flowOk = e.flow ? (e.flow.netUsd >= 0 ? 1 : 0) : 0;
  add(
    'Repeat LPs and LP net flow',
    e.flow === null && e.repeat === null ? null : presence * 0.6 + flowOk * 0.4,
    w.lps,
    `${e.repeat?.present ?? 0} repeat LPs, net flow ${e.flow ? (e.flow.netUsd >= 0 ? 'not negative' : 'negative') : 'unknown'}`,
  );

  const trend = e.holderTrend.value;
  add(
    'Holder trend (7d)',
    trend === null ? null : Math.max(0, Math.min(1, (trend + 5) / 10)),
    w.holders,
    trend === null ? (e.holderTrend.note ?? 'unknown') : `${trend.toFixed(1)}%`,
  );

  add(
    'Safety',
    e.security.safeLike === null ? null : e.security.safeLike && e.security.highRisk.length === 0 ? 1 : 0,
    w.safety,
    `CMC level ${e.security.level ?? 'unknown'}`,
  );

  const total = parts.reduce((sum, part) => sum + part.points, 0);
  return { total: Math.round(total * 10) / 10, max: 100, parts };
}
