import type { CmcClient } from '../cmc/client.js';
import {
  ENDPOINTS,
  getAltSeason,
  getFearGreed,
  getGlobalMetrics,
  getNativeOhlcv,
  getNativeQuote,
} from '../cmc/endpoints.js';
import type { ChainConfig } from '../config.js';
import { derived, direct } from './metric.js';
import type { Metric, Regime, RegimeName } from './types.js';

export type Vote = -1 | 0 | 1;

export const REGIME_RULES = {
  fearGreed: { low: 25, high: 60 },
  altSeason: { low: 25, high: 60 },
  marketCap24h: { low: -3, high: 3 },
  native7d: { low: -8, high: 8 },
  native30d: { low: -15, high: 15 },
  riskOffAt: -2,
  riskOnAt: 2,
} as const;

export function vote(value: number | null, low: number, high: number): Vote {
  if (value === null) return 0;
  return value <= low ? -1 : value >= high ? 1 : 0;
}

export function decide(votes: readonly Vote[]): { regime: RegimeName; points: number } {
  const points = votes.reduce<number>((sum, value) => sum + value, 0);
  if (votes.length === 0) return { regime: 'UNKNOWN', points: 0 };
  if (points <= REGIME_RULES.riskOffAt) return { regime: 'RISK_OFF', points };
  if (points >= REGIME_RULES.riskOnAt) return { regime: 'RISK_ON', points };
  return { regime: 'NEUTRAL', points };
}

/** Changes the plan text only. It never moves a threshold. */
export async function getRegime(cmc: CmcClient, chain: ChainConfig): Promise<Regime> {
  const inputs: Regime['inputs'] = [];
  const errors: string[] = [];
  const add = (name: string, metric: Metric, limits: { low: number; high: number }, detail: string) => {
    if (metric.value === null) errors.push(`${name}: no value`);
    else inputs.push({ name, metric, vote: vote(metric.value, limits.low, limits.high), detail });
  };
  const load = async <T>(name: string, job: () => Promise<T>): Promise<T | null> => {
    try {
      return await job();
    } catch (error) {
      errors.push(`${name}: ${(error as Error).message}`);
      return null;
    }
  };

  // The calls run together; the inputs are added afterwards so their order never depends on timing.
  const [fear, season, global, quote, candles] = await Promise.all([
    load('Fear and Greed', () => getFearGreed(cmc)),
    load('Altcoin season', () => getAltSeason(cmc)),
    load('Total market cap 24h', () => getGlobalMetrics(cmc)),
    load(`${chain.nativeSymbol} trend`, () => getNativeQuote(cmc, chain)),
    cmc.available(ENDPOINTS.ohlcv).ok ? load(`${chain.nativeSymbol} OHLCV`, () => getNativeOhlcv(cmc, chain)) : null,
  ]);
  if (fear) {
    add(
      'Fear and Greed',
      direct(fear.data.data.value, 'index', fear.receipt),
      REGIME_RULES.fearGreed,
      fear.data.data.value_classification,
    );
  }
  if (season) {
    add(
      'Altcoin season',
      direct(season.data.data.altcoin_index, 'index', season.receipt),
      REGIME_RULES.altSeason,
      'CMC Altcoin Season Index',
    );
  }
  if (global) {
    add(
      'Total market cap 24h',
      direct(global.data.data.quote.USD.total_market_cap_yesterday_percentage_change, 'pct', global.receipt),
      REGIME_RULES.marketCap24h,
      'change since yesterday',
    );
  }
  let change30: Metric | null = null;
  if (quote) {
    const row = quote.data.data[0]?.quote[0];
    add(
      `${chain.nativeSymbol} 7d`,
      direct(row?.percent_change_7d ?? null, 'pct', quote.receipt),
      REGIME_RULES.native7d,
      '7-day change',
    );
    change30 = direct(row?.percent_change_30d ?? null, 'pct', quote.receipt, 'from quotes/latest');
  }
  const first = candles?.data.data[0];
  const last = candles?.data.data.at(-1);
  if (candles && first && last && first.open > 0) {
    change30 = derived((last.close / first.open - 1) * 100, 'pct', [candles.receipt.id], 'from 30 daily candles');
  }
  if (change30) add(`${chain.nativeSymbol} 30d`, change30, REGIME_RULES.native30d, '30-day change');

  return { ...decide(inputs.map((input) => input.vote)), inputs, errors };
}
