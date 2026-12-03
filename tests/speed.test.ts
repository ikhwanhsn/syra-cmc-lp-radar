import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { msToNextMinute } from '../src/cmc/client.js';
import { Limiter } from '../src/cmc/limiter.js';
import { loadConfig } from '../src/config.js';
import { BodyCache } from '../src/server/cache.js';
import { createRoutes } from '../src/server/routes.js';

describe('Limiter', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('spends the minute in one burst, then waits for the window to roll', async () => {
    const limiter = new Limiter(100, 0, 10);
    let started = 0;
    for (let i = 0; i < 12; i++) void limiter.run(async () => void (started += 1));
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toBe(9); // 90% for background work
    await vi.advanceTimersByTimeAsync(59_000);
    expect(started).toBe(9);
    await vi.advanceTimersByTimeAsync(1_100);
    expect(started).toBe(12);
  });

  it('keeps room for urgent calls and never passes the full window', async () => {
    const limiter = new Limiter(100, 0, 10);
    let normal = 0;
    let urgent = 0;
    for (let i = 0; i < 12; i++) void limiter.run(async () => void (normal += 1));
    for (let i = 0; i < 3; i++) void limiter.run(async () => void (urgent += 1), true);
    await vi.advanceTimersByTimeAsync(0);
    expect([normal, urgent]).toEqual([9, 1]);
  });

  it('lets urgent calls pass a queue and frees the slot of a failed job', async () => {
    const limiter = new Limiter(1, 0);
    const order: string[] = [];
    const failed = limiter.run(async () => {
      throw new Error('nope');
    });
    const normal = limiter.run(async () => void order.push('normal'));
    const urgent = limiter.run(async () => void order.push('urgent'), true);
    await expect(failed).rejects.toThrow('nope');
    await Promise.all([normal, urgent]);
    expect(order).toEqual(['urgent', 'normal']);
  });

  it('holds everyone during a pause, and respects spacing', async () => {
    const limiter = new Limiter(5, 1_000);
    let started = 0;
    limiter.pause(5_000);
    for (let i = 0; i < 3; i++) void limiter.run(async () => void (started += 1));
    await vi.advanceTimersByTimeAsync(4_900);
    expect(started).toBe(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(started).toBe(1);
    await vi.advanceTimersByTimeAsync(2_100);
    expect(started).toBe(3);
  });
});

it('waits for the minute reset after a keyed 429', () => {
  expect(msToNextMinute(Date.parse('2026-12-03T09:47:41Z'))).toBe(20_000);
  expect(msToNextMinute(Date.parse('2026-12-03T09:48:00Z'))).toBe(61_000);
});

describe('versioned responses', () => {
  const app = createApp(loadConfig({ CMC_MODE: 'recorded' }));
  const routes = createRoutes(app);
  beforeAll(async () => {
    await app.radar.scan();
    app.live.start();
    app.live.refresh();
  });

  it.each(['radar?limit=300', 'regime', 'repeat-lps', 'live', 'evidence'])('answers 304 for /api/%s', async (path) => {
    const first = await routes.request(`/api/${path}`);
    const etag = first.headers.get('etag') as string;
    expect(first.status).toBe(200);
    expect(((await first.json()) as { receipts: unknown[] }).receipts).toBeInstanceOf(Array);
    const again = await routes.request(`/api/${path}`, { headers: { 'If-None-Match': etag } });
    expect(again.status).toBe(304);
    expect(await again.text()).toBe('');
    expect((await routes.request(`/api/${path}`, { headers: { 'If-None-Match': 'W/"old"' } })).status).toBe(200);
  });

  it('gives full and compact receipts different tags, and full proof by id', async () => {
    const full = await routes.request('/api/radar');
    const compact = await routes.request('/api/radar?receipts=compact');
    expect(compact.headers.get('etag')).not.toBe(full.headers.get('etag'));
    const a = (await full.json()) as { receipts: { id: string; excerpt: string }[] };
    const b = (await compact.json()) as { receipts: { id: string; excerpt?: string }[] };
    expect(b.receipts.map((item) => item.id)).toEqual(a.receipts.map((item) => item.id));
    expect(b.receipts[0]).not.toHaveProperty('excerpt');
    const id = a.receipts[0]?.id as string;
    const proof = (await (await routes.request(`/api/receipts?ids=${id},nope`)).json()) as typeof a;
    expect(proof.receipts).toEqual([a.receipts[0]]);
  });

  it('never matches a tag from another process', () => {
    expect(new BodyCache().etag('v')).not.toBe(new BodyCache().etag('v'));
  });

  it('builds a body once per version', () => {
    const cache = new BodyCache();
    const build = vi.fn(() => ({ n: 1 }));
    cache.body('k', 'a', build);
    cache.body('k', 'a', build);
    cache.body('k', 'b', build);
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('serves the regime from memory', async () => {
    expect(await app.radar.regime()).toBe(await app.radar.regime());
  });

  it('answers 503 on health only while warming', async () => {
    expect((await createRoutes(app, { warming: () => true }).request('/api/health')).status).toBe(503);
    expect((await routes.request('/api/health')).status).toBe(200);
  });
});
