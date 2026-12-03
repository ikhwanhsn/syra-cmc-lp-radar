import type { Candle } from '../cmc/schemas.js';
import { stdev } from './metric.js';

const HOUR = 3_600_000;

/** Candles that end at or before `at`, within the last `hours`. Never looks ahead. */
export function windowBefore(candles: readonly Candle[], at: number, hours: number): Candle[] {
  return candles.filter((candle) => candle.ts + HOUR <= at && candle.ts >= at - hours * HOUR);
}

/** Standard deviation of hourly log returns, in percent. Needs 24 returns. */
export function hourlyVolPct(candles: readonly Candle[]): number | null {
  const returns: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const previous = candles[i - 1] as Candle;
    const current = candles[i] as Candle;
    // A gap is not a one-hour return.
    if (current.ts - previous.ts > 1.5 * HOUR) continue;
    returns.push(Math.log(current.close / previous.close));
  }
  if (returns.length < 24) return null;
  const sd = stdev(returns);
  return sd === null ? null : sd * 100;
}

/**
 * Distance of the last close below the highest hourly close, in percent. Highs are not used:
 * CMC token candles carry wicks thousands of times above the close (see docs/API_FEEDBACK.md).
 */
export function drawdownPct(candles: readonly Candle[]): number | null {
  const last = candles.at(-1);
  if (!last) return null;
  const high = Math.max(...candles.map((candle) => candle.close));
  return high > 0 ? Math.max(0, (1 - last.close / high) * 100) : null;
}

export function changePct(candles: readonly Candle[], hours: number): number | null {
  const last = candles.at(-1);
  if (!last) return null;
  const target = last.ts - hours * HOUR;
  const start = candles.filter((candle) => candle.ts <= target).at(-1);
  if (!start || target - start.ts > 3 * HOUR) return null;
  return (last.close / start.close - 1) * 100;
}

/** Deepest hourly close below the entry price, in percent. */
export function maxDrawdownPct(candles: readonly Candle[], entry: number): number | null {
  if (candles.length === 0 || entry <= 0) return null;
  const low = Math.min(...candles.map((candle) => candle.close));
  return Math.max(0, (1 - low / entry) * 100);
}

/** Keyless candles without a window can start far in the past. Stale series are not used. */
export function isStale(candles: readonly Candle[], now: number, maxHours = 6): boolean {
  const last = candles.at(-1);
  return !last || now - last.ts > maxHours * HOUR;
}
