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
  const run = async (name: string, job: () => Promise<void>) => {
    try {
      await job();
    } catch (error) {
      errors.push(`${name}: ${(error as Error).message}`);
    }
  };

  await run('Fear and Greed', async () => {
    const { data, receipt } = await getFearGreed(cmc);
    add(
      'Fear and Greed',
      direct(data.data.value, 'index', receipt),
      REGIME_RULES.fearGreed,
      data.data.value_classification,
    );
  });
  await run('Altcoin season', async () => {
    const { data, receipt } = await getAltSeason(cmc);
    add(
      'Altcoin season',
      direct(data.data.altcoin_index, 'index', receipt),
      REGIME_RULES.altSeason,
      'CMC Altcoin Season Index',
    );
  });
  await run('Total market cap 24h', async () => {
    const { data, receipt } = await getGlobalMetrics(cmc);
    add(
      'Total market cap 24h',
      direct(data.data.quote.USD.total_market_cap_yesterday_percentage_change, 'pct', receipt),
      REGIME_RULES.marketCap24h,
      'change since yesterday',
    );
  });
  let change30: Metric | null = null;
  await run(`${chain.nativeSymbol} trend`, async () => {
    const { data, receipt } = await getNativeQuote(cmc, chain);
    const quote = data.data[0]?.quote[0];
    add(
      `${chain.nativeSymbol} 7d`,
      direct(quote?.percent_change_7d ?? null, 'pct', receipt),
      REGIME_RULES.native7d,
      '7-day change',
    );
    change30 = direct(quote?.percent_change_30d ?? null, 'pct', receipt, 'from quotes/latest');
  });
  if (cmc.available(ENDPOINTS.ohlcv).ok) {
    await run(`${chain.nativeSymbol} OHLCV`, async () => {
      const { data, receipt } = await getNativeOhlcv(cmc, chain);
      const first = data.data[0];
      const last = data.data.at(-1);
      if (first && last && first.open > 0) {
        change30 = derived((last.close / first.open - 1) * 100, 'pct', [receipt.id], 'from 30 daily candles');
      }
    });
  }
  if (change30) add(`${chain.nativeSymbol} 30d`, change30, REGIME_RULES.native30d, '30-day change');

  return { ...decide(inputs.map((input) => input.vote)), inputs, errors };
}
