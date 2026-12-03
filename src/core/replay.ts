import type { Candle } from '../cmc/schemas.js';
import { changePct, drawdownPct, hourlyVolPct, maxDrawdownPct, windowBefore } from './candles.js';
import { median } from './metric.js';
import { RULES } from './rules.js';
import type { LpEvent } from './types.js';

const HOUR = 3_600_000;

export type ReplayClass = 'COOLED_LIKE' | 'FRENZY_LIKE' | 'OTHER';

export interface ReplaySample {
  token: string;
  at: number;
  cls: ReplayClass;
  lpFlow: 'ok' | 'negative' | 'unknown';
  maxDrawdown: number;
  vol: number | null;
  move: number;
  /** Next-24h volume over prior-24h volume: does the trading (and so the fees) continue? */
  volumeKept: number | null;
}

export interface ReplayInput {
  token: string;
  /** Pool creation time from token/pools pubAt. */
  createdAt: number;
  candles: readonly Candle[];
  events: readonly LpEvent[];
  /** Oldest event fetched, or null when the full history is known. */
  oldestEvent: number | null;
  eventsKnown: boolean;
}

/**
 * Historical liquidity is not available, so turnover is left out on purpose: using today's
 * liquidity for a past moment would be look-ahead.
 */
export function classifyAt(
  input: ReplayInput,
  at: number,
): { cls: ReplayClass; lpFlow: ReplaySample['lpFlow'] } | null {
  const age = (at - input.createdAt) / HOUR;
  if (age <= 0) return null;
  const last14d = windowBefore(input.candles, at, 14 * 24);
  const last = last14d.at(-1);
  if (!last || at - last.ts > 3 * HOUR) return null;

  const change = changePct(last14d, 24);
  if (age < RULES.frenzy.maxAgeHours || (change !== null && change > RULES.frenzy.change24hPct)) {
    return { cls: 'FRENZY_LIKE', lpFlow: 'unknown' };
  }
  const vol = hourlyVolPct(windowBefore(input.candles, at, 48));
  const drawdown = drawdownPct(last14d);
  if (vol === null || drawdown === null) return null;

  let lpFlow: ReplaySample['lpFlow'] = 'unknown';
  const covered = input.eventsKnown && (input.oldestEvent === null || input.oldestEvent <= at - 24 * HOUR);
  if (covered) {
    const net = input.events
      .filter((event) => event.ts >= at - 24 * HOUR && event.ts < at)
      .reduce((sum, event) => sum + (event.type === 'add' ? event.usd : event.type === 'remove' ? -event.usd : 0), 0);
    lpFlow = net >= 0 ? 'ok' : 'negative';
  }
  const c = RULES.cooled;
  const cooled =
    age >= c.minAgeHours &&
    age <= c.maxAgeHours &&
    vol <= c.maxHourlyVolPct &&
    drawdown >= c.minDrawdownPct &&
    drawdown <= c.maxDrawdownPct &&
    lpFlow !== 'negative';
  return { cls: cooled ? 'COOLED_LIKE' : 'OTHER', lpFlow };
}

/** Non-overlapping daily samples whose 24h outcome is fully in the data. */
export function replayToken(input: ReplayInput, now: number): ReplaySample[] {
  const samples: ReplaySample[] = [];
  for (let at = now - 24 * HOUR; at >= now - 14 * 24 * HOUR; at -= 24 * HOUR) {
    const result = classifyAt(input, at);
    if (!result) continue;
    const before = windowBefore(input.candles, at, 24);
    const after = input.candles.filter((candle) => candle.ts >= at && candle.ts + HOUR <= at + 24 * HOUR);
    const entry = before.at(-1)?.close;
    const exit = after.at(-1)?.close;
    if (!entry || !exit || after.length < 12) continue;
    const prior = before.reduce((sum, candle) => sum + candle.volume, 0);
    const next = after.reduce((sum, candle) => sum + candle.volume, 0);
    samples.push({
      token: input.token,
      at,
      ...result,
      maxDrawdown: maxDrawdownPct(after, entry) ?? 0,
      vol: after.length >= 20 ? returnsVol([entry, ...after.map((candle) => candle.close)]) : null,
      move: (exit / entry - 1) * 100,
      volumeKept: prior > 0 ? next / prior : null,
    });
  }
  return samples;
}

function returnsVol(closes: number[]): number | null {
  const returns = closes.slice(1).map((close, index) => Math.log(close / (closes[index] as number)));
  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
  const variance = returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance) * 100;
}

export interface ReplaySummary {
  cls: ReplayClass;
  samples: number;
  tokens: number;
  maxDrawdown: number | null;
  /** Median of per-token medians, so one token with many samples does not dominate. */
  tokenDrawdown: number | null;
  vol: number | null;
  move: number | null;
  volumeKept: number | null;
  brokeHalf: number;
}

export function summarize(samples: readonly ReplaySample[], cls: ReplayClass): ReplaySummary {
  const list = samples.filter((sample) => sample.cls === cls);
  const numbers = (pick: (sample: ReplaySample) => number | null) =>
    median(list.map(pick).filter((value): value is number => value !== null));
  const perToken = [...new Set(list.map((sample) => sample.token))]
    .map((token) => median(list.filter((sample) => sample.token === token).map((sample) => sample.maxDrawdown)))
    .filter((value): value is number => value !== null);
  return {
    cls,
    samples: list.length,
    tokens: new Set(list.map((sample) => sample.token)).size,
    maxDrawdown: numbers((sample) => sample.maxDrawdown),
    tokenDrawdown: median(perToken),
    vol: numbers((sample) => sample.vol),
    move: numbers((sample) => sample.move),
    volumeKept: numbers((sample) => sample.volumeKept),
    brokeHalf: list.filter((sample) => sample.maxDrawdown >= RULES.plan.depthPct).length,
  };
}
