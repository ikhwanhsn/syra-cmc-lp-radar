import { Budget } from '../src/cmc/budget.js';
import { CmcClient, type ClientOptions } from '../src/cmc/client.js';
import { Limiter } from '../src/cmc/limiter.js';
import type { Transport, UpstreamRequest, UpstreamResponse } from '../src/cmc/transport.js';
import type { Candle } from '../src/cmc/schemas.js';
import { derived, missing } from '../src/core/metric.js';
import type { Enrichment, LpEvent, LpFlow, UniversePool } from '../src/core/types.js';

export const NOW = Date.parse('2026-12-03T00:00:00Z');
export const HOUR = 3_600_000;
export const SOL = 'So11111111111111111111111111111111111111112';
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

export const ok = (data: unknown, credits = 1) =>
  JSON.stringify({
    data,
    status: {
      timestamp: '2026-12-03T00:00:00Z',
      error_code: '0',
      error_message: '',
      elapsed: 1,
      credit_count: credits,
    },
  });
export const fail = (code: string, message = 'nope') =>
  JSON.stringify({ status: { timestamp: 'x', error_code: code, error_message: message, elapsed: 0, credit_count: 0 } });

type Handler = (request: UpstreamRequest, base: string, key: string | undefined) => { status?: number; text: string };

export class FakeTransport implements Transport {
  readonly kind = 'live' as const;
  calls: { request: UpstreamRequest; base: string; key: string | undefined }[] = [];
  constructor(private readonly handler: Handler) {}
  async send(request: UpstreamRequest, base: string, key: string | undefined): Promise<UpstreamResponse> {
    this.calls.push({ request, base, key });
    const { status = 200, text } = this.handler(request, base, key);
    return { status, text };
  }
}

export function client(handler: Handler, options: Partial<ClientOptions> = {}) {
  const transport = new FakeTransport(handler);
  const budget = options.budget ?? new Budget(null, 100, 100, () => NOW);
  const slept: number[] = [];
  const limiter = new Limiter(5, 0);
  limiter.pause = () => undefined;
  const cmc = new CmcClient({
    transport,
    budget,
    limiter,
    now: () => NOW,
    sleep: async (ms) => {
      slept.push(ms);
    },
    ...options,
  });
  return { cmc, transport, budget, slept };
}

export function makePool(
  over: Partial<{
    turnover: number | null;
    liquidity: number;
    volume: number;
    change: number | null;
    suspect: string;
    address: string;
    token: string;
  }> = {},
): UniversePool {
  const liquidity = over.liquidity ?? 100_000;
  const turnover = over.turnover === undefined ? 4 : over.turnover;
  return {
    address: over.address ?? 'pool1',
    name: 'RUN/wSOL',
    chain: 'solana',
    dex: 'meteora-dlmm',
    kind: 'RUNNER',
    target: { address: over.token ?? 'tokenA', symbol: 'RUN', name: 'Runner' },
    quote: { address: SOL, symbol: 'wSOL', name: 'Wrapped SOL' },
    targetIsBase: true,
    priceUsd: derived(0.02, 'usd', ['rp']),
    change24h: derived(over.change === undefined ? -5 : over.change, 'pct', ['rp']),
    liquidity: derived(liquidity, 'usd', ['rp']),
    volume24h: derived(over.volume ?? liquidity * (turnover ?? 0), 'usd', ['rp']),
    turnover: derived(turnover, 'x', ['rp']),
    suspect: over.suspect ?? null,
    receiptIds: ['rp'],
  };
}

export const makeFlow = (over: Partial<LpFlow> = {}): LpFlow => ({
  adds: 5,
  removes: 2,
  addUsd: 5000,
  removeUsd: 2000,
  netUsd: 3000,
  makers: 4,
  largestRemoveUsd: 1500,
  largestRemovePct: 1.5,
  netOutflowPct: -3,
  coverageHours: 24,
  complete: true,
  sharedPools: 1,
  receiptIds: ['rf'],
  ...over,
});

export function makeEnrichment(
  over: Partial<Enrichment> & { age?: number | null; vol?: number | null; dd?: number | null } = {},
): Enrichment {
  const { age, vol, dd, ...rest } = over;
  return {
    ageHours: derived(age === undefined ? 120 : age, 'hours', ['ra']),
    hourlyVol: derived(vol === undefined ? 9 : vol, 'pct', ['rc']),
    drawdown: derived(dd === undefined ? 50 : dd, 'pct', ['rc']),
    change24h: derived(-5, 'pct', ['rc']),
    holders: derived(1000, 'count', ['rh']),
    holderTrend: missing('pct', 'needs Startup key'),
    flow: makeFlow(),
    repeat: { present: 3, netUsd24h: 100, wallets: ['a', 'b', 'c'], receiptIds: ['rf'] },
    security: { level: 'safe', safeLike: true, highRisk: [], otherHits: [], receiptIds: ['rs'] },
    tags: [],
    tagReceiptIds: [],
    candleSource: 'token',
    errors: [],
    ...rest,
  };
}

let seq = 0;
export const makeEvent = (over: Partial<LpEvent> = {}): LpEvent => ({
  id: `tx${++seq}:1`,
  ts: NOW,
  type: 'add',
  token: 'tokenA',
  quote: SOL,
  usd: 1000,
  maker: 'walletA',
  tx: `tx${seq}`,
  receiptId: `re${seq}`,
  ...over,
});

/** Hourly candles ending at `end`, from a list of closes. */
export const makeCandles = (closes: number[], end = NOW, volume = 1000): Candle[] =>
  closes.map((close, index) => ({
    open: close,
    high: close,
    low: close,
    close,
    volume,
    ts: end - (closes.length - index) * HOUR,
  }));
