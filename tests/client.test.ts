import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Budget } from '../src/cmc/budget.js';
import { CACHE_LIMIT, CmcClient, CmcError, parseStatus } from '../src/cmc/client.js';
import {
  ENDPOINTS,
  getHolders,
  getLiquidityChanges,
  getNativeOhlcv,
  getSpotPairs,
  getTrending,
} from '../src/cmc/endpoints.js';
import { classifyFailure } from '../src/cmc/keyless.js';
import { Limiter, mapLimit } from '../src/cmc/limiter.js';
import { ReceiptStore, redact, sha256, type Receipt } from '../src/cmc/receipts.js';
import { buildUrl, LiveTransport, recordingKey, RecordedTransport } from '../src/cmc/transport.js';
import { getChain } from '../src/config.js';
import { NOW, client, fail, ok } from './helpers.js';

const any = z.unknown();
const chain = getChain('solana');
const KEY = ['unit', 'test', 'key', 'value'].join('-');

async function caught(job: Promise<unknown>): Promise<CmcError> {
  try {
    await job;
  } catch (error) {
    return error as CmcError;
  }
  throw new Error('Expected a failure');
}

describe('memory bounds', () => {
  const call = (cmc: CmcClient, n: number, ttlSec: number) =>
    cmc.call(ENDPOINTS.fearGreed, { schema: any, params: { n }, ttlSec });

  it('evicts expired entries on the next store, wherever they sit', async () => {
    let now = NOW;
    const { cmc } = client(() => ({ text: ok({}) }), { now: () => now });
    await call(cmc, 1, 1000);
    await call(cmc, 2, 10);
    await call(cmc, 3, 10);
    now += 10_000;
    await call(cmc, 4, 10);
    expect([...cmc['cache'].values()].map((entry) => entry.receipt.params.n)).toEqual([1, 4]);
  });

  it('keeps at most CACHE_LIMIT entries and drops the oldest', async () => {
    const { cmc, transport } = client(() => ({ text: ok({}) }));
    for (let n = 0; n < CACHE_LIMIT + 5; n++) await call(cmc, n, 60);
    expect(CACHE_LIMIT).toBe(400);
    expect(cmc.cacheSize).toBe(CACHE_LIMIT);
    const before = transport.calls.length;
    await call(cmc, CACHE_LIMIT + 4, 60);
    expect(transport.calls).toHaveLength(before);
    await call(cmc, 0, 60);
    expect(transport.calls).toHaveLength(before + 1);
  });

  it('caches first pages but not pages behind a cursor', async () => {
    const { cmc, transport } = client((request) => ({
      text: request.path.includes('spot-pairs') ? ok([]) : ok({ lcs: [], lastId: '' }),
    }));
    const lps = (lastId?: string) => getLiquidityChanges(cmc, chain, { token: 't', limit: 100, lastId, ttlSec: 60 });
    const pairs = (scrollId?: string) =>
      getSpotPairs(cmc, chain, { dex: 'meteora-dlmm', limit: 100, liquidityMin: 1, volumeMin: 1, scrollId });
    for (const page of [lps, pairs]) {
      const start = transport.calls.length;
      const size = cmc.cacheSize;
      await page('cursor');
      await page('cursor');
      expect(transport.calls.length - start).toBe(2);
      expect(cmc.cacheSize).toBe(size);
      await page();
      await page();
      expect(transport.calls.length - start).toBe(3);
      expect(cmc.cacheSize).toBe(size + 1);
    }
  });

  it('keeps 2000 REST receipts by default', async () => {
    const { cmc } = client(() => ({ text: ok({}) }));
    for (let n = 0; n < 2005; n++) await cmc.call(ENDPOINTS.fearGreed, { schema: any, params: { n } });
    expect(cmc.receipts.restSize).toBe(2000);
  });
});

describe('receipts', () => {
  it('describes a successful call', async () => {
    const { cmc } = client(() => ({ text: ok({ value: 11 }) }));
    const { receipt } = await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(receipt).toMatchObject({
      endpoint: '/v3/fear-and-greed/latest',
      method: 'GET',
      mode: 'keyless',
      httpStatus: 200,
      cache: 'live',
    });
    expect(receipt.sha256).toBe(sha256(ok({ value: 11 })));
    expect(receipt.cmcStatus?.credit_count).toBe(1);
    expect(receipt.fetchedAt).toBe('2026-12-03T00:00:00.000Z');
  });

  it('limits the excerpt to 600 characters', async () => {
    const { cmc } = client(() => ({ text: ok('x'.repeat(5000)) }));
    const { receipt } = await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(receipt.excerpt).toHaveLength(600);
  });

  it('never holds the key, even when the server echoes it', async () => {
    const { cmc } = client(() => ({ text: ok({ echo: KEY }) }), { apiKey: KEY });
    await cmc.call(ENDPOINTS.fearGreed, { schema: any, params: { note: KEY } });
    expect(JSON.stringify(cmc.receipts.latest(10))).not.toContain(KEY);
  });

  it('keeps a receipt for failed calls too', async () => {
    const { cmc } = client(() => ({ status: 400, text: fail('400', 'Parameter error') }));
    const error = await caught(cmc.call(ENDPOINTS.holders, { schema: any }));
    expect(error.kind).toBe('request');
    expect(error.receipt?.httpStatus).toBe(400);
    expect(cmc.receipts.latest(5)).toHaveLength(1);
  });

  it('keeps REST receipts when the stream is busy', () => {
    const store = new ReceiptStore(10, 2);
    const add = (id: string, mode: Receipt['mode']) =>
      store.add({
        id,
        mode,
        endpoint: 'e',
        method: 'GET',
        params: {},
        httpStatus: 200,
        cmcStatus: null,
        fetchedAt: id,
        latencyMs: 0,
        cache: 'live',
        sha256: '',
        excerpt: '',
      });
    add('rest', 'keyed');
    for (const id of ['w1', 'w2', 'w3']) add(id, 'ws');
    expect(store.get('rest')).toBeDefined();
    expect(store.get('w1')).toBeUndefined();
    expect(store.pick(['rest', 'rest', 'gone'])).toHaveLength(1);
  });

  it('redacts only real secrets', () => {
    expect(redact('abc longsecret abc', ['longsecret', undefined, ''])).toBe('abc [REDACTED] abc');
    expect(redact('abc', ['abc'])).toBe('abc');
  });
});

describe('requests', () => {
  it('uses the keyless root and no key without a key', async () => {
    const { cmc, transport } = client(() => ({ text: ok({}) }));
    await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(transport.calls[0]).toMatchObject({ base: 'https://pro-api.coinmarketcap.com/public-api', key: undefined });
  });

  it('uses the pro root with a key', async () => {
    const { cmc, transport } = client(() => ({ text: ok({}) }), { apiKey: KEY });
    await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(transport.calls[0]).toMatchObject({ base: 'https://pro-api.coinmarketcap.com', key: KEY });
  });

  it('refuses Startup endpoints without a key and makes no call', async () => {
    const { cmc, transport } = client(() => ({ text: ok({}) }));
    const error = await caught(getTrending(cmc, chain));
    expect(error).toMatchObject({ kind: 'plan', message: 'needs Startup key' });
    expect(transport.calls).toHaveLength(0);
  });

  it('sends tokenAddress, not address, to holders/count', async () => {
    const { cmc, transport } = client(() => ({ text: ok({ count: '17977' }) }));
    const { data } = await getHolders(cmc, chain, 'T');
    expect(data.data.count).toBe(17977);
    expect(transport.calls[0]?.request.params).toEqual({ platform: 'solana', tokenAddress: 'T' });
  });

  it('drops undefined params', async () => {
    const { cmc, transport } = client(() => ({ text: ok({ lcs: [] }) }));
    await getLiquidityChanges(cmc, chain, { token: 'T', limit: 10 });
    expect(transport.calls[0]?.request.params).not.toHaveProperty('startTime');
  });

  it('puts the key in a header only', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const transport = new LiveTransport((async (url: string, init: RequestInit) => {
      seen = { url, init };
      return new Response('{}');
    }) as unknown as typeof fetch);
    await transport.send({ method: 'POST', path: '/x', params: { a: 1 }, body: { b: 2 } }, 'https://h', KEY);
    expect(seen?.url).toBe('https://h/x?a=1');
    expect(seen?.url).not.toContain(KEY);
    expect((seen?.init.headers as Record<string, string>)['X-CMC_PRO_API_KEY']).toBe(KEY);
    expect(seen?.init.redirect).toBe('error');
  });

  it('builds urls without a stray question mark', () => {
    expect(buildUrl('https://h', { method: 'GET', path: '/x', params: {} })).toBe('https://h/x');
  });
});

describe('cache', () => {
  it('labels a hit with its age and makes no second call', async () => {
    let now = NOW;
    const { cmc, transport } = client(() => ({ text: ok({}) }), { now: () => now });
    await cmc.call(ENDPOINTS.fearGreed, { schema: any, ttlSec: 60 });
    now += 30_000;
    const { receipt } = await cmc.call(ENDPOINTS.fearGreed, { schema: any, ttlSec: 60 });
    expect(receipt.cache).toBe('cached:30');
    expect(transport.calls).toHaveLength(1);
    now += 31_000;
    await cmc.call(ENDPOINTS.fearGreed, { schema: any, ttlSec: 60 });
    expect(transport.calls).toHaveLength(2);
  });

  it('shares one call between concurrent callers', async () => {
    const { cmc, transport } = client(() => ({ text: ok({}) }));
    await Promise.all([cmc.call(ENDPOINTS.fearGreed, { schema: any }), cmc.call(ENDPOINTS.fearGreed, { schema: any })]);
    expect(transport.calls).toHaveLength(1);
  });

  it('ignores time windows in the identity of a call', () => {
    const make = (from: number) => recordingKey({ method: 'GET', path: '/x', params: { b: 1, a: 2, from } });
    expect(make(1)).toBe(make(2));
    expect(make(1)).toBe('GET /x?a=2&b=1');
  });
});

describe('failures', () => {
  it.each([
    [403, '1005', 'plan'],
    [403, '1006', 'plan'],
    [403, '1013', 'plan'],
    [401, '1001', 'auth'],
    [429, '1022', 'rate'],
    [429, '1010', 'credits'],
    [500, '500', 'server'],
    [400, '4002', 'request'],
    [403, '', 'plan'],
  ])('HTTP %i code %s is %s', (status, code, kind) => {
    expect(classifyFailure(status, code)).toBe(kind);
  });

  it('backs off on 1022 and then succeeds', async () => {
    let n = 0;
    const { cmc, slept } = client(() => (n++ < 2 ? { status: 429, text: fail('1022') } : { text: ok({ a: 1 }) }));
    await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(slept).toEqual([5000, 10000]);
  });

  it('gives up on a rate limit after six waits', async () => {
    const { cmc, transport } = client(() => ({ status: 429, text: fail('1022') }));
    expect((await caught(cmc.call(ENDPOINTS.fearGreed, { schema: any }))).kind).toBe('rate');
    expect(transport.calls).toHaveLength(7);
  });

  it('retries a 500 twice', async () => {
    const { cmc, transport } = client(() => ({ status: 500, text: fail('500', 'The system is busy') }));
    expect((await caught(cmc.call(ENDPOINTS.candles, { schema: any }))).kind).toBe('server');
    expect(transport.calls).toHaveLength(3);
  });

  it('retries network errors and reports them without the key', async () => {
    const { cmc } = client(
      () => {
        throw new Error(`connect failed ${KEY}`);
      },
      { apiKey: KEY },
    );
    const error = await caught(cmc.call(ENDPOINTS.candles, { schema: any }));
    expect(error.kind).toBe('network');
    expect(error.message).not.toContain(KEY);
  });

  it('treats an error_code inside HTTP 200 as a failure', async () => {
    const { cmc } = client(() => ({ status: 200, text: fail('4002', 'bad') }));
    expect((await caught(cmc.call(ENDPOINTS.holders, { schema: any }))).kind).toBe('request');
  });

  it('reports a changed response shape', async () => {
    const { cmc } = client(() => ({ text: ok('text') }));
    const error = await caught(cmc.call(ENDPOINTS.fearGreed, { schema: z.object({ data: z.number() }) }));
    expect(error.kind).toBe('schema');
    expect(error.message).toContain('data');
  });

  it('survives an HTML gateway page', async () => {
    const { cmc } = client(() => ({ status: 400, text: '<html>' }));
    expect((await caught(cmc.call(ENDPOINTS.holders, { schema: any }))).kind).toBe('request');
  });

  it('falls back to keyless when the key stops working', async () => {
    const { cmc, transport } = client(
      (_, __, key) => (key ? { status: 401, text: fail('1001', 'invalid') } : { text: ok({}) }),
      { apiKey: KEY },
    );
    const { receipt } = await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(receipt.mode).toBe('keyless');
    expect(cmc.degraded?.reason).toBe('invalid');
    expect(cmc.keyed).toBe(false);
    expect(transport.calls.map((call) => call.key)).toEqual([KEY, undefined]);
  });

  it('tells the live layer once when the key stops working, and saves every parallel call', async () => {
    const { cmc } = client((_, __, key) => (key ? { status: 401, text: fail('1001', 'invalid') } : { text: ok({}) }), {
      apiKey: KEY,
    });
    const reasons: string[] = [];
    cmc.onRetire = (reason) => reasons.push(reason);
    const results = await Promise.all(
      [1, 2, 3].map((n) => cmc.call(ENDPOINTS.fearGreed, { schema: any, params: { n } })),
    );
    expect(results.map(({ receipt }) => receipt.mode)).toEqual(['keyless', 'keyless', 'keyless']);
    expect(reasons).toEqual(['invalid']);
    expect(cmc.retired).toBeNull();
  });

  it('blocks a Startup endpoint after a plan error, so a downgraded key degrades once', async () => {
    const { cmc, transport } = client(() => ({ status: 403, text: fail('1006', 'plan') }), { apiKey: KEY });
    await caught(getNativeOhlcv(cmc, chain));
    expect(await caught(getNativeOhlcv(cmc, chain))).toMatchObject({ kind: 'plan' });
    expect(transport.calls).toHaveLength(1);
    expect(cmc.blockedEndpoints()).toEqual([{ endpoint: 'ohlcv', reason: 'plan' }]);
    expect(cmc.keyed).toBe(true);
  });

  it('puts the key aside when a Startup endpoint that worked starts returning plan errors', async () => {
    let downgraded = false;
    const { cmc, transport } = client(
      (request) =>
        downgraded && request.path.includes('trending')
          ? { status: 403, text: fail('1006', 'Your API Key subscription plan does not support this endpoint.') }
          : { text: ok({ leaderboardList: [] }) },
      { apiKey: KEY },
    );
    const reasons: string[] = [];
    cmc.onRetire = (reason) => reasons.push(reason);
    await getTrending(cmc, chain);
    downgraded = true;
    cmc['cache'].clear();
    expect(await caught(getTrending(cmc, chain))).toMatchObject({ kind: 'plan' });
    expect(cmc.keyed).toBe(false);
    expect(cmc.retired?.reason).toContain('lost Startup access');
    expect(reasons).toHaveLength(1);
    expect(cmc.available(ENDPOINTS.trending)).toEqual({ ok: false, reason: 'needs Startup key' });
    // Keyless endpoints keep working, without the key and without billed credits.
    await getHolders(cmc, chain, 'token');
    expect(transport.calls.at(-1)?.key).toBeUndefined();
    expect(cmc.budget.usage().rest).toBe(1);
  });

  it('does not retire the key for an endpoint that never worked', async () => {
    const { cmc } = client(() => ({ status: 403, text: fail('1006', 'plan') }), { apiKey: KEY });
    await caught(getTrending(cmc, chain));
    expect(cmc.keyed).toBe(true);
    expect(cmc.retired).toBeNull();
    cmc.retireKey('manual');
    expect(cmc.retired?.reason).toBe('manual');
    cmc.retireKey('again');
    expect(cmc.retired?.reason).toBe('manual');
  });

  it('parses both status styles', () => {
    expect(parseStatus({ status: { error_code: 0, credit_count: 4, elapsed: 2 } })?.error_code).toBe('0');
    expect(parseStatus({ status: { error_code: '1013' } })?.credit_count).toBe(0);
    expect(parseStatus(null)).toBeNull();
    expect(parseStatus({ status: null })).toBeNull();
  });
});

describe('budget', () => {
  it('counts keyed credits and stops non-essential calls at the cap', async () => {
    const budget = new Budget(null, 10, 100, () => NOW);
    const { cmc } = client(() => ({ text: ok({}, 10) }), { apiKey: KEY, budget });
    await cmc.call(ENDPOINTS.candles, { schema: any });
    expect((await caught(cmc.call(ENDPOINTS.token, { schema: any }))).kind).toBe('budget');
    await cmc.call(ENDPOINTS.fearGreed, { schema: any, essential: true });
    expect((await caught(cmc.call(ENDPOINTS.altSeason, { schema: any, essential: true }))).kind).toBe('budget');
  });

  it('does not bill keyless calls', async () => {
    const { cmc, budget } = client(() => ({ text: ok({}, 500) }));
    await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(budget.usage()).toMatchObject({ rest: 0, keylessReported: 500, keylessCalls: 1, restBlocked: false });
  });

  it('prices WebSocket messages at 0.025 and has its own cap', () => {
    const budget = new Budget(null, 100, 1, () => NOW);
    for (let i = 0; i < 39; i++) budget.addWsMessage();
    expect(budget.canStream()).toBe(true);
    budget.addWsMessage();
    expect(budget.usage().wsCredits).toBeCloseTo(1);
    expect(budget.canStream()).toBe(false);
    expect(budget.canCallRest(false)).toBe(true);
  });

  it('persists and starts again on a new UTC day', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'radar-')), 'nested', 'usage.json');
    let now = NOW;
    const first = new Budget(file, 100, 100, () => now);
    first.addRest(7, true);
    first.save();
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ rest: 7, day: '2026-12-03' });
    expect(new Budget(file, 100, 100, () => now).usage().rest).toBe(7);
    now += 24 * 3_600_000;
    expect(new Budget(file, 100, 100, () => now).usage().rest).toBe(0);
    expect(first.usage().rest).toBe(0);
  });

  it('ignores a broken counter file', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'radar-')), 'usage.json');
    writeFileSync(file, '{oops');
    expect(new Budget(file, 1, 1, () => NOW).usage().total).toBe(0);
  });
});

describe('limiter', () => {
  it('keeps to its concurrency', async () => {
    const limiter = new Limiter(2, 0);
    let active = 0;
    let peak = 0;
    await Promise.all(
      Array.from({ length: 8 }, () =>
        limiter.run(async () => {
          peak = Math.max(peak, ++active);
          await new Promise((resolve) => setTimeout(resolve, 2));
          active -= 1;
        }),
      ),
    );
    expect(peak).toBe(2);
  });

  it('spaces starts and honours a pause', async () => {
    const limiter = new Limiter(1, 15);
    const at: number[] = [];
    await limiter.run(async () => void at.push(Date.now()));
    limiter.pause(40);
    await limiter.run(async () => void at.push(Date.now()));
    expect((at[1] as number) - (at[0] as number)).toBeGreaterThanOrEqual(35);
  });

  it('frees its slot when a job throws', async () => {
    const limiter = new Limiter(1, 0);
    await expect(limiter.run(() => Promise.reject(new Error('x')))).rejects.toThrow('x');
    expect(await limiter.run(async () => 5)).toBe(5);
  });

  it('maps in order', async () => {
    expect(await mapLimit([3, 1, 2], 2, async (n) => n * 2)).toEqual([6, 2, 4]);
  });
});

describe('recorded mode', () => {
  it('replays the committed session and never needs a key', async () => {
    const transport = new RecordedTransport('tests/fixtures/session');
    const cmc = new CmcClient({ transport, budget: new Budget(null, 1, 1) });
    const { receipt } = await cmc.call(ENDPOINTS.fearGreed, { schema: any });
    expect(receipt.cache).toBe('recorded');
    expect(receipt.fetchedAt).toMatch(/^2026-12-/);
    expect(cmc.budget.usage().keylessCalls).toBe(0);
  });

  it('says so when a call was not recorded', async () => {
    const cmc = new CmcClient({
      transport: new RecordedTransport('tests/fixtures/session'),
      budget: new Budget(null, 1, 1),
    });
    expect((await caught(cmc.call(ENDPOINTS.token, { schema: any, params: { address: 'nope' } }))).kind).toBe(
      'not_recorded',
    );
  });

  it('explains a missing recording', () => {
    expect(() => new RecordedTransport('nowhere')).toThrow(/pnpm evidence/);
  });
});
