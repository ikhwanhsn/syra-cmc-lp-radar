import { describe, expect, it } from 'vitest';
import { changePct, drawdownPct, hourlyVolPct, isStale, maxDrawdownPct, windowBefore } from '../src/core/candles.js';
import { summarizeSecurity } from '../src/core/enrich.js';
import { dedupe, dexOf, eventsForQuote, summarizeFlow, toEvents } from '../src/core/lpFlow.js';
import { direct, labelOf, median, shortAddress, stdev, usd } from '../src/core/metric.js';
import { buildPlan, exitPlan } from '../src/core/plan.js';
import { collectReceiptIds, pickShortlist, sortRows } from '../src/core/radar.js';
import { decide, vote } from '../src/core/regime.js';
import { findRepeatLps, presence } from '../src/core/repeatLps.js';
import { classifyAt, replayToken, summarize } from '../src/core/replay.js';
import { classify, RULES } from '../src/core/rules.js';
import { band, scorePool } from '../src/core/score.js';
import { cleanName, eligible, toPool } from '../src/core/universe.js';
import { CHAINS, getChain, loadConfig, quoteSymbol, sameAddress } from '../src/config.js';
import { spotPairSchema, type LiquidityChangeRow } from '../src/cmc/schemas.js';
import type { Receipt } from '../src/cmc/receipts.js';
import type { RadarRow } from '../src/core/types.js';
import { HOUR, NOW, SOL, USDC, makeCandles, makeEnrichment, makeEvent, makeFlow, makePool } from './helpers.js';

const chain = getChain('solana');
const receipt: Receipt = {
  id: 'r1',
  endpoint: 'e',
  method: 'GET',
  params: {},
  mode: 'keyless',
  httpStatus: 200,
  cmcStatus: null,
  fetchedAt: '2026-12-03T00:00:00Z',
  latencyMs: 1,
  cache: 'live',
  sha256: '',
  excerpt: '',
};
const pair = (over: Record<string, unknown> = {}, quote: Record<string, unknown> = {}) =>
  spotPairSchema.parse({
    contract_address: 'pool',
    name: 'RUN/wSOL',
    scroll_id: 'x',
    base_asset_symbol: 'RUN',
    base_asset_name: 'Runner',
    base_asset_contract_address: 'tokenA',
    quote_asset_symbol: 'wSOL',
    quote_asset_name: 'Wrapped SOL',
    quote_asset_contract_address: SOL,
    dex_id: '9882',
    dex_slug: 'meteora-dlmm',
    last_updated: 'x',
    created_at: null,
    quote: [
      {
        price: 0.02,
        price_by_quote_asset: 0.0002,
        volume_24h: 400_000,
        liquidity: 100_000,
        percent_change_price_24h: 0.05,
        ...quote,
      },
    ],
    ...over,
  });

describe('candles', () => {
  it('needs 24 hourly returns for volatility', () => {
    expect(hourlyVolPct(makeCandles(Array(24).fill(1)))).toBeNull();
    expect(hourlyVolPct(makeCandles(Array(25).fill(1)))).toBe(0);
  });
  it('measures volatility of an alternating series', () => {
    expect(hourlyVolPct(makeCandles(Array.from({ length: 49 }, (_, i) => (i % 2 ? 1.1 : 1))))).toBeCloseTo(9.63, 1);
  });
  it('does not treat a gap as an hourly return', () => {
    const candles = makeCandles(Array(30).fill(1));
    candles.push({ ...(candles.at(-1) as (typeof candles)[0]), close: 50, ts: NOW + 10 * HOUR });
    expect(hourlyVolPct(candles)).toBe(0);
  });
  it('measures drawdown from the highest close and ignores bad wicks', () => {
    const candles = makeCandles([1, 2, 1]);
    (candles[0] as { high: number }).high = 12_000;
    expect(drawdownPct(candles)).toBe(50);
    expect(drawdownPct([])).toBeNull();
  });
  it('measures a 24h change and refuses to bridge gaps', () => {
    expect(changePct(makeCandles(Array.from({ length: 26 }, (_, i) => (i < 5 ? 1 : 2))), 24)).toBe(100);
    expect(changePct(makeCandles([1, 2]), 24)).toBeNull();
    expect(changePct([], 24)).toBeNull();
  });
  it('never includes a candle that closes after the moment', () => {
    const candles = makeCandles([1, 2, 3, 4]);
    expect(windowBefore(candles, NOW - 2 * HOUR, 24).map((c) => c.close)).toEqual([1, 2]);
  });
  it('flags stale series', () => {
    expect(isStale(makeCandles([1]), NOW)).toBe(false);
    expect(isStale(makeCandles([1], NOW - 10 * HOUR), NOW)).toBe(true);
    expect(isStale([], NOW)).toBe(true);
  });
  it('measures max drawdown from entry', () => {
    expect(maxDrawdownPct(makeCandles([1, 0.4, 2]), 1)).toBeCloseTo(60);
    expect(maxDrawdownPct(makeCandles([2, 3]), 1)).toBe(0);
    expect(maxDrawdownPct([], 1)).toBeNull();
  });
});

describe('universe', () => {
  it('reads a token/SOL pair and scales the fraction to percent', () => {
    const pool = toPool(pair(), chain, receipt);
    expect(pool).toMatchObject({ kind: 'RUNNER', targetIsBase: true, target: { symbol: 'RUN' }, suspect: null });
    expect(pool.change24h.value).toBeCloseTo(5);
    expect(pool.turnover.value).toBe(4);
    expect(pool.liquidity.receiptIds).toEqual(['r1']);
  });
  it('does not use the SOL change for a SOL/token pair, and derives the token price', () => {
    const pool = toPool(
      pair(
        {
          base_asset_contract_address: SOL,
          base_asset_symbol: 'wSOL',
          quote_asset_contract_address: 'stock',
          quote_asset_symbol: 'STK',
        },
        { price: 70, price_by_quote_asset: 0.14 },
      ),
      chain,
      receipt,
    );
    expect(pool).toMatchObject({ kind: 'RUNNER', targetIsBase: false, target: { symbol: 'STK' } });
    expect(pool.change24h.value).toBeNull();
    expect(pool.priceUsd.value).toBeCloseTo(500);
    expect(pool.priceUsd.label).toBe('DERIVED');
  });
  it('separates quote-only and no-quote pairs', () => {
    expect(toPool(pair({ base_asset_contract_address: USDC }), chain, receipt).kind).toBe('QUOTE_ONLY');
    expect(toPool(pair({ quote_asset_contract_address: 'other' }), chain, receipt).kind).toBe('NO_QUOTE');
  });
  it('marks zero liquidity and above 200x as suspect', () => {
    expect(toPool(pair({}, { liquidity: 0 }), chain, receipt).suspect).toMatch(/zero liquidity/);
    expect(toPool(pair({}, { liquidity: 1 }), chain, receipt).suspect).toMatch(/400000x/);
    expect(toPool(pair({}, { liquidity: 2000 }), chain, receipt).suspect).toBeNull(); // exactly 200x
  });
  it('keeps only usable pools, most active first', () => {
    const list = [
      makePool({ address: 'a', turnover: 2 }),
      makePool({ address: 'b', turnover: 9 }),
      makePool({ address: 'c', suspect: 'x' }),
      makePool({ address: 'd', liquidity: 10 }),
    ];
    expect(eligible(list, { liquidityMin: 20_000, volumeMin: 50_000 }).map((p) => p.address)).toEqual(['b', 'a']);
  });
  it('spends a small shortlist on distinct in-band tokens first', () => {
    const list = [
      makePool({ address: 'hot', token: 'H', turnover: 90 }),
      makePool({ address: 'a1', token: 'A', turnover: 4, change: -30 }),
      makePool({ address: 'a2', token: 'A', turnover: 4, change: -29 }),
      makePool({ address: 'b', token: 'B', turnover: 3, change: 2 }),
      makePool({ address: 'thin', token: 'C', turnover: 0.2 }),
    ];
    expect(pickShortlist(list, 4).map((p) => p.address)).toEqual(['a1', 'b', 'a2', 'hot']);
    expect(pickShortlist(list, 9)).toHaveLength(5);
  });
});

describe('classification', () => {
  const run = (pool = makePool(), e = makeEnrichment()) => classify(pool, e).classification;

  it('accepts a cooled runner, and every check has a source', () => {
    const verdict = classify(makePool(), makeEnrichment());
    expect(verdict.classification).toBe('COOLED_RUNNER');
    expect(verdict.missing).toEqual([]);
    expect(
      verdict.checks.filter((c) => !c.rule.startsWith('not on the new')).every((c) => c.receiptIds.length > 0),
    ).toBe(true);
  });
  it('puts suspect data first', () => {
    expect(run(makePool({ suspect: 'bad' }), makeEnrichment())).toBe('DATA_SUSPECT');
  });
  it.each([
    ['age under 24h', makePool(), makeEnrichment({ age: 23.9 })],
    ['turnover above 20x', makePool({ turnover: 20.1 }), makeEnrichment()],
    ['24h change above 100%', makePool({ change: 101 }), makeEnrichment()],
    ['trending while under 48h', makePool(), makeEnrichment({ age: 47, tags: ['trending'] })],
    ['new while under 48h', makePool(), makeEnrichment({ age: 30, tags: ['new'] })],
  ])('calls frenzy on %s', (_, pool, e) => {
    expect(run(pool, e)).toBe('FRENZY');
  });
  it('does not call frenzy on an old trending token or exactly at the limits', () => {
    expect(run(makePool(), makeEnrichment({ age: 49, tags: ['trending'] }))).toBe('COOLED_RUNNER');
    expect(run(makePool({ turnover: 20, change: 100 }), makeEnrichment({ age: 24 }))).toBe('WATCH');
  });
  it('ignores meme and gainer tags for frenzy', () => {
    expect(run(makePool(), makeEnrichment({ age: 48, tags: ['meme', 'gainer'] }))).toBe('COOLED_RUNNER');
  });
  it('uses candle change when the pair change is missing', () => {
    const e = makeEnrichment();
    e.change24h.value = 150;
    expect(run(makePool({ change: null }), e)).toBe('FRENZY');
  });
  it.each([
    [
      'an unsafe level',
      makeEnrichment({ security: { level: 'warning', safeLike: false, highRisk: [], otherHits: [], receiptIds: [] } }),
    ],
    [
      'a high-risk hit',
      makeEnrichment({
        security: { level: 'safe', safeLike: true, highRisk: ['Honeypot'], otherHits: [], receiptIds: [] },
      }),
    ],
    ['a large single remove', makeEnrichment({ flow: makeFlow({ largestRemovePct: 30.1 }) })],
  ])('blocks on %s', (_, e) => {
    expect(run(makePool(), e)).toBe('RISK_BLOCK');
  });
  it('lists frenzy reasons next to a risk block', () => {
    const verdict = classify(makePool({ turnover: 50 }), makeEnrichment({ flow: makeFlow({ largestRemovePct: 90 }) }));
    expect(verdict.classification).toBe('RISK_BLOCK');
    expect(verdict.reasons.join()).toContain('turnover');
  });
  it('needs both low turnover and low volatility for too thin', () => {
    expect(run(makePool({ turnover: 0.9 }), makeEnrichment({ vol: 1.9 }))).toBe('TOO_THIN');
    expect(run(makePool({ turnover: 0.9 }), makeEnrichment({ vol: 2 }))).toBe('WATCH');
    expect(run(makePool({ turnover: 0.9 }), makeEnrichment({ vol: null }))).toBe('WATCH');
  });
  it.each([
    ['age 47h', makePool(), makeEnrichment({ age: 47 })],
    ['age over 21 days', makePool(), makeEnrichment({ age: 21 * 24 + 1 })],
    ['turnover under 1.5x', makePool({ turnover: 1.4 }), makeEnrichment()],
    ['turnover over 8x', makePool({ turnover: 8.1 }), makeEnrichment()],
    ['vol over 15%', makePool(), makeEnrichment({ vol: 15.1 })],
    ['drawdown under 35%', makePool(), makeEnrichment({ dd: 34 })],
    ['drawdown over 70%', makePool(), makeEnrichment({ dd: 71 })],
    [
      'two repeat LPs and negative flow',
      makePool(),
      makeEnrichment({
        flow: makeFlow({ netUsd: -1 }),
        repeat: { present: 2, netUsd24h: 0, wallets: [], receiptIds: [] },
      }),
    ],
  ])('only watches at %s', (_, pool, e) => {
    const verdict = classify(pool, e);
    expect(verdict.classification).toBe('WATCH');
    expect(verdict.reasons).toHaveLength(1);
  });
  it('accepts repeat LPs with negative flow, or flow with no repeat LPs', () => {
    expect(run(makePool(), makeEnrichment({ flow: makeFlow({ netUsd: -500 }) }))).toBe('COOLED_RUNNER');
    expect(run(makePool(), makeEnrichment({ repeat: { present: 0, netUsd24h: 0, wallets: [], receiptIds: [] } }))).toBe(
      'COOLED_RUNNER',
    );
  });
  it('does not let repeat LPs excuse a heavy 24h outflow (the CLAUDIA case)', () => {
    const e = makeEnrichment({
      flow: makeFlow({ addUsd: 58_610, removeUsd: 216_930, netUsd: -158_320, netOutflowPct: 234, sharedPools: 4 }),
    });
    const verdict = classify(makePool(), e);
    expect(verdict.classification).toBe('WATCH');
    expect(verdict.reasons[0]).toContain('net outflow');
    expect(verdict.reasons[0]).toContain('shared by 4 pools');
  });
  it('allows a small outflow and falls back to the sign when liquidity is unknown', () => {
    expect(run(makePool(), makeEnrichment({ flow: makeFlow({ netUsd: -500, netOutflowPct: 25 }) }))).toBe(
      'COOLED_RUNNER',
    );
    expect(
      run(
        makePool(),
        makeEnrichment({
          flow: makeFlow({ netUsd: -500, netOutflowPct: null }),
          repeat: { present: 0, netUsd24h: 0, wallets: [], receiptIds: [] },
        }),
      ),
    ).toBe('WATCH');
  });
  it.each([
    ['age', makeEnrichment({ age: null })],
    ['volatility', makeEnrichment({ vol: null })],
    ['drawdown', makeEnrichment({ dd: null })],
    ['LP data', makeEnrichment({ flow: null, repeat: null })],
  ])('never promotes a pool with unknown %s', (_, e) => {
    const verdict = classify(makePool(), e);
    expect(verdict.classification).toBe('WATCH');
    expect(verdict.missing.length).toBeGreaterThan(0);
  });
  it('watches a pool with no enrichment', () => {
    expect(classify(makePool(), null).classification).toBe('WATCH');
  });
});

describe('score', () => {
  it('has weights that add up to 100', () => {
    expect(Object.values(RULES.weights).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('is 1 in band and falls to 0 at the edges', () => {
    expect(band(5, 0, 4, 6, 10)).toBe(1);
    expect(band(2, 0, 4, 6, 10)).toBe(0.5);
    expect(band(8, 0, 4, 6, 10)).toBe(0.5);
    expect(band(0, 0, 4, 6, 10)).toBe(0);
    expect(band(10, 0, 4, 6, 10)).toBe(0);
  });
  it('gives an ideal pool 100', () => {
    const e = makeEnrichment({ repeat: { present: 5, netUsd24h: 1, wallets: [], receiptIds: [] } });
    e.holderTrend = { ...e.holderTrend, value: 8 };
    expect(scorePool(makePool(), e).total).toBe(100);
  });
  it('scores missing inputs 0 and says so', () => {
    const score = scorePool(
      makePool({ turnover: null }),
      makeEnrichment({
        age: null,
        vol: null,
        dd: null,
        flow: null,
        repeat: null,
        security: { level: null, safeLike: null, highRisk: [], otherHits: [], receiptIds: [] },
      }),
    );
    expect(score.total).toBe(0);
    expect(score.parts.every((part) => part.detail.includes('missing'))).toBe(true);
  });
  it('takes the flow share away when net flow is negative', () => {
    const part = (e: ReturnType<typeof makeEnrichment>) =>
      scorePool(makePool(), e).parts.find((p) => p.name.startsWith('Repeat'))?.points;
    expect((part(makeEnrichment()) ?? 0) - (part(makeEnrichment({ flow: makeFlow({ netUsd: -1 }) })) ?? 0)).toBeCloseTo(
      8,
    );
  });
  it('is deterministic', () => {
    expect(scorePool(makePool(), makeEnrichment())).toEqual(scorePool(makePool(), makeEnrichment()));
  });
});

describe('LP flow', () => {
  const row = (over: Partial<LiquidityChangeRow> = {}): LiquidityChangeRow =>
    ({
      ts: NOW - HOUR,
      tp: 'add',
      eid: 9882,
      en: 'Meteora DLMM',
      t0a: 'tokenA',
      t1a: SOL,
      t0s: 'RUN',
      t1s: 'SOL',
      a0: 1,
      a1: 1,
      tu: 500,
      m: 'w',
      txn: 't',
      lgid: '1',
      ...over,
    }) as LiquidityChangeRow;
  const dex = dexOf(chain, 'meteora-dlmm');

  it('keeps only rows of this DEX and known types', () => {
    expect(
      toEvents(
        [row(), row({ eid: 1 }), row({ tp: 'other' }), row({ tu: null }), row({ ts: null })],
        'tokenA',
        dex,
        'r',
      ),
    ).toHaveLength(1);
  });
  it('falls back to the DEX name without an exchange id', () => {
    expect(toEvents([row({ en: 'X' }), row()], 'tokenA', { label: 'X' }, 'r')).toHaveLength(1);
    expect(dexOf(chain, 'unknown')).toEqual({ label: 'unknown' });
  });
  it('turns signed USD positive and finds the quote on either side', () => {
    const [a, b] = toEvents(
      [row({ tp: 'remove', tu: -74 }), row({ t0a: USDC, t1a: 'tokenA', lgid: '2' })],
      'tokenA',
      dex,
      'r',
    );
    expect(a).toMatchObject({ type: 'remove', usd: 74, quote: SOL });
    expect(b?.quote).toBe(USDC);
  });
  it('removes duplicates by tx and log id', () => {
    const event = makeEvent();
    expect(dedupe([event, { ...event }, makeEvent()])).toHaveLength(2);
  });
  it('sums the last 24h only and reports partial coverage', () => {
    const flow = summarizeFlow(
      [
        makeEvent({ usd: 100 }),
        makeEvent({ type: 'remove', usd: 300 }),
        makeEvent({ usd: 9999, ts: NOW - 25 * HOUR }),
        makeEvent({ type: 'migrate', usd: 5 }),
      ],
      { now: NOW, oldestFetched: NOW - 6 * HOUR, groupLiquidityUsd: 1000, sharedPools: 2, receiptIds: ['r'] },
    );
    expect(flow).toMatchObject({
      adds: 1,
      removes: 1,
      netUsd: -200,
      largestRemoveUsd: 300,
      largestRemovePct: 30,
      netOutflowPct: 20,
      complete: false,
      coverageHours: 6,
      sharedPools: 2,
    });
  });
  it('is complete when history reaches back far enough', () => {
    const base = { now: NOW, groupLiquidityUsd: null, sharedPools: 1, receiptIds: [] };
    expect(summarizeFlow([], { ...base, oldestFetched: NOW - 30 * HOUR })).toMatchObject({
      complete: true,
      coverageHours: 24,
      largestRemovePct: null,
    });
    expect(summarizeFlow([], { ...base, oldestFetched: null }).complete).toBe(true);
  });
  it('splits events by quote', () => {
    expect(eventsForQuote([makeEvent(), makeEvent({ quote: USDC })], SOL)).toHaveLength(1);
  });
});

describe('repeat LPs', () => {
  const adds = (maker: string, tokens: string[]) => tokens.map((token) => makeEvent({ maker, token, ts: NOW - HOUR }));
  const symbols = new Map([['A', 'AAA']]);

  it('needs adds in three different tokens', () => {
    const list = findRepeatLps([...adds('w1', ['A', 'B', 'C']), ...adds('w2', ['A', 'A', 'A', 'B'])], symbols, NOW);
    expect(list.map((lp) => lp.wallet)).toEqual(['w1']);
    expect(list[0]).toMatchObject({ tokenCount: 3, adds: 3, netUsd: 3000 });
    expect(list[0]?.receiptIds).toHaveLength(3);
    expect(list[0]?.tokens.map((t) => t.symbol)).toContain('AAA');
  });
  it('does not count removes or migrations as adds', () => {
    const events = [
      ...adds('w', ['A', 'B']),
      makeEvent({ maker: 'w', token: 'C', type: 'remove' }),
      makeEvent({ maker: 'w', token: 'D', type: 'migrate' }),
    ];
    expect(findRepeatLps(events, symbols, NOW)).toEqual([]);
  });
  it('only looks at the last 72 hours', () => {
    const events = adds('w', ['A', 'B', 'C']);
    (events[0] as { ts: number }).ts = NOW - 73 * HOUR;
    expect(findRepeatLps(events, symbols, NOW)).toEqual([]);
  });
  it('nets removes and ranks by token count', () => {
    const list = findRepeatLps(
      [
        ...adds('w1', ['A', 'B', 'C']),
        ...adds('w2', ['A', 'B', 'C', 'D']),
        makeEvent({ maker: 'w1', token: 'A', type: 'remove', usd: 5000 }),
      ],
      symbols,
      NOW,
    );
    expect(list.map((lp) => lp.wallet)).toEqual(['w2', 'w1']);
    expect(list[1]?.netUsd).toBe(-2000);
  });
  it('is present when the latest event is an add', () => {
    const set = new Set(['in', 'out']);
    const result = presence(
      [
        makeEvent({ maker: 'in', ts: NOW - 2 * HOUR, type: 'remove', usd: 10 }),
        makeEvent({ maker: 'in', ts: NOW - HOUR, usd: 30 }),
        makeEvent({ maker: 'out', ts: NOW - 2 * HOUR }),
        makeEvent({ maker: 'out', ts: NOW - HOUR, type: 'remove' }),
        makeEvent({ maker: 'stranger' }),
      ],
      set,
      NOW,
    );
    expect(result).toMatchObject({ present: 1, wallets: ['in'], netUsd24h: 20 });
  });
});

describe('security', () => {
  const item = (over: object) => ({
    code: 'Honeypot',
    riskCode: 'honeypot',
    riskyLevel: 'r',
    isHit: true,
    des: '',
    ...over,
  });
  it('separates high-risk hits', () => {
    expect(
      summarizeSecurity(
        [
          {
            securityLevel: 'safe',
            securityItems: [item({}), item({ code: 'Tax', riskyLevel: 'y' }), item({ isHit: false })],
          },
        ],
        'r',
      ),
    ).toMatchObject({ safeLike: true, highRisk: ['Honeypot'], otherHits: ['Tax'] });
  });
  it('treats no data as unknown, not as safe', () => {
    expect(summarizeSecurity([], 'r')).toMatchObject({ level: null, safeLike: null });
  });
  it('does not call an unfamiliar level safe', () => {
    expect(summarizeSecurity([{ securityLevel: 'danger', securityItems: [] }], 'r').safeLike).toBe(false);
  });
});

describe('regime', () => {
  it('votes at the limits', () => {
    expect([vote(25, 25, 60), vote(26, 25, 60), vote(60, 25, 60), vote(null, 25, 60)]).toEqual([-1, 0, 1, 0]);
  });
  it('decides from the sum', () => {
    expect(decide([-1, -1, 0]).regime).toBe('RISK_OFF');
    expect(decide([-1, 1, 0]).regime).toBe('NEUTRAL');
    expect(decide([1, 1, 1]).regime).toBe('RISK_ON');
    expect(decide([]).regime).toBe('UNKNOWN');
  });
});

describe('plan', () => {
  const row = (over: Partial<RadarRow> = {}): RadarRow => {
    const pool = makePool();
    const enrichment = makeEnrichment();
    return { pool, enrichment, verdict: classify(pool, enrichment), score: null, ...over };
  };
  const regime = { regime: 'RISK_OFF' as const, points: -2, inputs: [], errors: [] };

  it('puts a 50% band below price and caps size at 5% of liquidity', () => {
    const plan = buildPlan(row(), null);
    expect(plan).toMatchObject({ eligible: true, band: { topUsd: 0.02, bottomUsd: 0.01 } });
    expect(plan.size).toContain('$5,000');
    expect(plan.receiptIds.length).toBeGreaterThan(0);
  });
  it('changes only text in RISK_OFF', () => {
    const calm = buildPlan(row(), { ...regime, regime: 'NEUTRAL' });
    const off = buildPlan(row(), regime);
    expect(off.regimeNote).toContain('SOL-only');
    expect(off.band).toEqual(calm.band);
    expect(off.size).toEqual(calm.size);
  });
  it('gives no plan to other classes and never says buy', () => {
    const plan = buildPlan(row({ verdict: classify(makePool({ turnover: 50 }), makeEnrichment()) }), regime);
    expect(plan.eligible).toBe(false);
    expect(plan.headline).toContain('FRENZY');
    expect(plan.disclaimer).toContain('Not a recommendation');
  });
  it('copes with unknown price and liquidity', () => {
    const r = row();
    r.pool.priceUsd.value = null;
    r.pool.liquidity.value = null;
    expect(buildPlan({ ...r, enrichment: null }, null).band.bottomUsd).toBeNull();
  });
  it('warns instead of saying no exit signal when LPs are leaving', () => {
    const r = row({ verdict: { classification: 'WATCH', reasons: [], missing: [], checks: [] } });
    r.enrichment = makeEnrichment({ flow: makeFlow({ netUsd: -158_320, netOutflowPct: 234 }) });
    expect(exitPlan(r)).toContain('234% of liquidity');
    r.enrichment.flow = makeFlow({ netUsd: -158_320, netOutflowPct: 234, complete: false, coverageHours: 9.5 });
    expect(exitPlan(r)).toContain('in the 9.5h of history CMC returned');
    expect(exitPlan(r)).not.toContain('No exit signal');
  });
  it.each(['RISK_BLOCK', 'FRENZY', 'DATA_SUSPECT', 'TOO_THIN', 'WATCH'] as const)(
    'has exit text for %s',
    (classification) => {
      expect(
        exitPlan(row({ verdict: { classification, reasons: [], missing: [], checks: [] } })).length,
      ).toBeGreaterThan(20);
    },
  );
});

describe('replay', () => {
  const series = (n: number, f: (i: number) => number) => makeCandles(Array.from({ length: n }, (_, i) => f(i)));
  const base = { token: 'T', createdAt: NOW - 10 * 24 * HOUR, events: [], oldestEvent: null, eventsKnown: true };
  const noisy = (i: number) => (i < 100 ? 10 : 5) * (1 + (i % 2) * 0.05);

  it('calls a young pool frenzy-like', () => {
    expect(classifyAt({ ...base, createdAt: NOW - 10 * HOUR, candles: series(10, () => 1) }, NOW)?.cls).toBe(
      'FRENZY_LIKE',
    );
  });
  it('calls a doubled price frenzy-like', () => {
    expect(classifyAt({ ...base, candles: series(60, (i) => (i > 50 ? 2.5 : 1)) }, NOW)?.cls).toBe('FRENZY_LIKE');
  });
  it('finds a cooled pool and rejects it on known negative flow', () => {
    const input = { ...base, candles: series(200, noisy) };
    expect(classifyAt(input, NOW)).toEqual({ cls: 'COOLED_LIKE', lpFlow: 'ok' });
    expect(classifyAt({ ...input, events: [makeEvent({ type: 'remove', ts: NOW - HOUR })] }, NOW)).toEqual({
      cls: 'OTHER',
      lpFlow: 'negative',
    });
    expect(classifyAt({ ...input, oldestEvent: NOW - HOUR }, NOW)?.lpFlow).toBe('unknown');
  });
  it('does not change its answer when the future changes', () => {
    const past = series(200, noisy);
    const at = NOW - 48 * HOUR;
    const changed = past.map((c) => (c.ts >= at ? { ...c, close: 999, high: 999 } : c));
    expect(classifyAt({ ...base, candles: changed }, at)).toEqual(classifyAt({ ...base, candles: past }, at));
  });
  it('skips moments before the pool existed or without data', () => {
    expect(classifyAt({ ...base, createdAt: NOW + 1, candles: [] }, NOW)).toBeNull();
    expect(classifyAt({ ...base, candles: [] }, NOW)).toBeNull();
  });
  it('measures outcomes and summarises by class', () => {
    const samples = replayToken({ ...base, candles: series(200, noisy) }, NOW);
    expect(samples.length).toBeGreaterThan(2);
    expect(samples.every((s) => s.volumeKept === 1 && s.maxDrawdown < 60)).toBe(true);
    const summary = summarize(samples, samples[0]?.cls ?? 'OTHER');
    expect(summary.tokens).toBe(1);
    expect(summarize([], 'COOLED_LIKE')).toMatchObject({ samples: 0, maxDrawdown: null });
  });
});

describe('small helpers', () => {
  it('labels receipts', () => {
    expect(labelOf(receipt)).toBe('LIVE');
    expect(labelOf({ ...receipt, cache: 'cached:5' })).toBe('CACHED');
    expect(labelOf({ ...receipt, cache: 'recorded' })).toBe('RECORDED');
    expect(direct(1, 'usd', receipt, 'n')).toMatchObject({ label: 'LIVE', note: 'n' });
  });
  it('does statistics', () => {
    expect([median([]), median([3, 1, 2]), median([1, 2, 3, 4]), stdev([1])]).toEqual([null, 2, 2.5, null]);
    expect([usd(-1234), usd(1.5), shortAddress('abcdefghijklmnop'), shortAddress('abc')]).toEqual([
      '-$1,234',
      '$1.5',
      'abcd…mnop',
      'abc',
    ]);
  });
  it('collects receipt ids at any depth', () => {
    expect([
      ...collectReceiptIds({ a: { receiptIds: ['x'] }, b: [{ receiptId: 'y' }], tagReceiptIds: ['z'], c: null }),
    ]).toEqual(['x', 'y', 'z']);
  });
  it('sorts by class, then score', () => {
    const row = (classification: RadarRow['verdict']['classification'], total: number): RadarRow => ({
      pool: makePool(),
      enrichment: null,
      verdict: { classification, reasons: [], missing: [], checks: [] },
      score: { total, max: 100, parts: [] },
    });
    expect(
      sortRows([row('FRENZY', 99), row('WATCH', 5), row('WATCH', 50), row('COOLED_RUNNER', 1)]).map(
        (r) => r.score?.total,
      ),
    ).toEqual([1, 50, 5, 99]);
  });
});

describe('config', () => {
  it('picks the mode and never holds a key in recorded mode', () => {
    expect(loadConfig({}).mode).toBe('keyless');
    expect(loadConfig({ CMC_PRO_API_KEY: 'k' })).toMatchObject({ mode: 'keyed', shortlist: 40 });
    expect(loadConfig({ CMC_PRO_API_KEY: 'k', CMC_MODE: 'recorded' })).toMatchObject({
      mode: 'recorded',
      apiKey: undefined,
    });
  });
  it('rejects bad numbers', () => {
    expect(() => loadConfig({ CMC_DAILY_CREDIT_CAP: 'lots' })).toThrow();
    const until = { CMC_PRO_API_KEY: 'k', CMC_KEY_UNTIL: '2026-12-10T00:00:00Z' };
    expect(loadConfig(until, Date.parse('2026-12-09T23:00:00Z'))).toMatchObject({ mode: 'keyed', keyRetired: null });
    expect(loadConfig(until, Date.parse('2026-12-10T00:00:00Z'))).toMatchObject({
      mode: 'keyless',
      apiKey: undefined,
      keylessShortlist: 10,
    });
    expect(loadConfig(until, Date.parse('2026-12-11T00:00:00Z')).keyRetired).toContain('has passed');
    expect(() => loadConfig({ CMC_KEY_UNTIL: 'soon' })).toThrow();
    expect(loadConfig({ CMC_DAILY_CREDIT_CAP: '' }).dailyCreditCap).toBe(15_000);
  });
  it('knows its chains', () => {
    expect(Object.values(CHAINS).map((c) => c.platformId)).toEqual([16, 14, 199, 1]);
    expect(() => getChain('moon')).toThrow(/Unknown chain/);
    expect(quoteSymbol(getChain('bsc'), '0x55D398326f99059fF775485246999027B3197955')).toBe('USDT');
    expect(sameAddress('0xAb', '0xaB')).toBe(true);
    expect(sameAddress('Ab', 'aB')).toBe(false);
  });
});

describe('token names', () => {
  it('masks slurs and leaves ordinary names alone', () => {
    expect(cleanName('Nigga Its Over')).toBe('N**** Its Over');
    expect(cleanName('Wrapped SOL')).toBe('Wrapped SOL');
    expect(cleanName('Niger Delta')).toBe('Niger Delta');
  });
});
