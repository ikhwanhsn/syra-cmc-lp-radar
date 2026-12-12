import { readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp, type App } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { CmcClient } from '../src/cmc/client.js';
import { Budget } from '../src/cmc/budget.js';
import { ENDPOINTS, WS_CHANNELS } from '../src/cmc/endpoints.js';
import type { Transport } from '../src/cmc/transport.js';
import { Radar, type Scan } from '../src/core/radar.js';
import { RULES } from '../src/core/rules.js';
import { Hub } from '../src/live/sse.js';
import { Watchlist } from '../src/live/watchlist.js';
import { LiveLayer, normaliseLiquidity, poolWindows } from '../src/live/ws.js';
import { createMcpServer } from '../src/mcp/server.js';
import { TOOLS } from '../src/mcp/tools.js';
import { createRoutes } from '../src/server/routes.js';
import { modeInfo } from '../src/views.js';
import { fail, makeEvent, ok, SOL } from './helpers.js';

// Every response here is a real CMC answer saved by scripts/capture-evidence.ts.
const recorded = () => createApp(loadConfig({ CMC_MODE: 'recorded' }));
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
const json = async (res: Response | Promise<Response>): Promise<any> => (await res).json();

let app: App;
let scan: Scan;
beforeAll(async () => {
  app = recorded();
  scan = await app.radar.scan();
  app.live.start();
  app.live.refresh();
});

const firstRow = () => scan.rows.find((row) => row.enrichment)!;

describe('recorded scan', () => {
  it('enriches exactly the recorded shortlist', () => {
    expect(scan.rows.filter((row) => row.enrichment)).toHaveLength(app.config.shortlist);
  });

  it('gives the same result twice', async () => {
    const again = await recorded().radar.scan();
    const strip = (s: Scan) => s.rows.map((r) => [r.pool.address, r.verdict.classification, r.score?.total]);
    expect(strip(again)).toEqual(strip(scan));
  });

  it('shares one running scan between callers', () => {
    const other = recorded();
    const job = other.radar.scan();
    expect(other.radar.scan()).toBe(job);
    return job;
  });

  it('only ranks pools that pass the safety rules', () => {
    for (const row of scan.rows) {
      const ranked = ['COOLED_RUNNER', 'WATCH'].includes(row.verdict.classification);
      expect(row.score !== null).toBe(ranked);
    }
  });

  it('never ranks a pool above the frenzy turnover', () => {
    for (const row of scan.rows.filter((r) => r.score)) {
      expect(row.pool.turnover.value!).toBeLessThan(RULES.frenzy.turnover ?? Infinity);
    }
  });

  it('flags suspect rows instead of hiding them', () => {
    const suspect = scan.rows.filter((row) => row.verdict.classification === 'DATA_SUSPECT');
    expect(suspect.length).toBeGreaterThan(0);
    expect(suspect.every((row) => row.pool.suspect && !row.score)).toBe(true);
  });

  it('backs each enriched metric with a receipt that exists', () => {
    for (const row of scan.rows.filter((r) => r.enrichment)) {
      for (const metric of [row.pool.liquidity, row.pool.volume24h, row.pool.turnover, row.enrichment!.drawdown]) {
        if (metric.value === null) continue;
        expect(metric.receiptIds.length).toBeGreaterThan(0);
        expect(app.cmc.receipts.pick(new Set(metric.receiptIds)).length).toBe(metric.receiptIds.length);
      }
    }
  });

  it('marks every receipt as recorded and never sends a key', () => {
    for (const receipt of app.cmc.receipts.latest(200)) {
      expect(receipt.cache).toBe('recorded');
      expect(JSON.stringify(receipt)).not.toMatch(/X-CMC_PRO_API_KEY/i);
    }
  });

  it('lists repeat LPs with at least the minimum token count', () => {
    expect(scan.repeatLps.length).toBeGreaterThan(0);
    expect(scan.repeatLps.every((lp) => lp.tokenCount >= RULES.repeatLp.minTokens)).toBe(true);
  });

  it('files the meme 403 as a known plan limit, not an error', () => {
    expect(scan.errors.join()).not.toMatch(/meme/);
    expect(scan.notes.join()).toMatch(/meme: HTTP 403 \(known plan limit/);
  });

  it('reads the regime from the recorded market calls', async () => {
    const regime = await app.radar.regime();
    expect(['RISK_OFF', 'NEUTRAL', 'RISK_ON']).toContain(regime.regime);
    expect(regime.inputs.every((input) => input.metric.receiptIds.length > 0)).toBe(true);
  });
});

describe('routes', () => {
  const api = () => createRoutes(app);

  it('reports health and the recorded label', async () => {
    const body = await json(api().request('/api/health'));
    expect(body).toMatchObject({ ok: true, mode: 'recorded', scanReady: true });
    expect(body.label).toContain('not live');
  });

  it('serves the live version and the saved thesis result', async () => {
    expect(await json(api().request('/api/version'))).toHaveProperty('bootedAt');
    const findings = await json(api().request('/api/findings'));
    expect(findings).toMatchObject({ status: 'INCONCLUSIVE', tried: 60 });
    expect(findings.classes.map((row: { cls: string }) => row.cls)).toContain('COOLED_LIKE');
  });

  it('serves the radar with receipts', async () => {
    const res = await api().request('/api/radar?limit=5');
    const body = await json(res);
    expect(body.rows).toHaveLength(5);
    expect(body.receipts.length).toBeGreaterThan(0);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('falls back to the default limit and rejects an unknown dex', async () => {
    expect((await json(api().request('/api/radar?limit=abc'))).rows.length).toBe(Math.min(50, scan.rows.length));
    expect((await api().request('/api/radar?dex=nope')).status).toBe(400);
  });

  it('returns a not-ready radar before the first scan, then scans', async () => {
    const fresh = recorded();
    const routes = createRoutes(fresh);
    const body = await json(routes.request('/api/radar'));
    expect(body).toMatchObject({ ready: false, rows: [] });
    await fresh.radar.scan();
    expect((await json(routes.request('/api/radar'))).ready).toBe(true);
  });

  it('serves a pool report with checks, plan, chart and events', async () => {
    const { pool } = firstRow();
    const body = await json(api().request(`/api/pool/${pool.address}`));
    expect(body.row.pool.address).toBe(pool.address);
    expect(body.row.verdict.checks.length).toBeGreaterThan(0);
    expect(body.plan.disclaimer).toBeTruthy();
    expect(body.chart.length).toBeGreaterThan(0);
    expect(body.receipts.length).toBeGreaterThan(3);
    expect(body.meteora).toBeNull();
  });

  it('rejects a malformed address before any upstream call', async () => {
    expect((await api().request('/api/pool/..%2F..%2Fetc')).status).toBe(400);
    expect((await api().request('/api/pool/abc')).status).toBe(400);
  });

  it('maps an upstream failure to 502 without leaking internals', async () => {
    const res = await api().request(`/api/pool/${SOL}`);
    expect(res.status).toBe(502);
    expect(Object.keys(await json(res)).sort()).toEqual(['endpoint', 'error', 'kind']);
  });

  it('hides unexpected errors', async () => {
    const broken = recorded();
    broken.radar.regime = () => Promise.reject(new Error('secret detail'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await createRoutes(broken).request('/api/regime');
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('secret detail');
    log.mockRestore();
  });

  it.each(['regime', 'repeat-lps', 'live', 'method', 'evidence', 'usage', 'watchlist', 'syra/status'])(
    'serves /api/%s',
    async (path) => {
      expect((await api().request(`/api/${path}`)).status).toBe(200);
    },
  );

  it('publishes openapi and llms.txt', async () => {
    const spec = await json(api().request('/openapi.json'));
    expect(Object.keys(spec.paths)).toEqual(expect.arrayContaining(['/api/radar', '/api/pool/{address}']));
    const text = await (await api().request('/llms.txt')).text();
    for (const tool of TOOLS) expect(text).toContain(tool.name);
  });

  it('has no raw CMC passthrough', async () => {
    for (const { path } of Object.values(ENDPOINTS)) {
      expect((await api().request(`/api${path}`)).status).toBe(404);
      expect((await api().request(path)).status).toBe(404);
    }
  });

  it('never says smart money', async () => {
    for (const path of ['/api/radar', '/api/method', '/api/repeat-lps', '/llms.txt']) {
      expect((await (await api().request(path)).text()).toLowerCase()).not.toContain('smart money');
    }
  });

  it('limits one client without limiting another', async () => {
    let ip = 'a';
    const routes = createRoutes(app, { clientIp: () => ip });
    let status = 200;
    for (let i = 0; i < 241; i++) status = (await routes.request('/api/usage')).status;
    expect(status).toBe(429);
    ip = 'b';
    expect((await routes.request('/api/usage')).status).toBe(200);
  });

  it('limits lookups of pools that are not in the scan', async () => {
    const routes = createRoutes(app);
    let status = 0;
    for (let i = 0; i < 21; i++) status = (await routes.request(`/api/pool/${SOL}`)).status;
    expect(status).toBe(429);
  });

  it('adds, lists and removes a watchlist pool', async () => {
    const own = recorded();
    await own.radar.scan();
    const routes = createRoutes(own);
    const { address } = firstRow().pool;
    const post = (body: unknown) =>
      routes.request('/api/watchlist', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      });
    expect((await post({ pool: address, bandBottom: 1, bandTop: 2 })).status).toBe(201);
    expect((await post({ pool: 'bad' })).status).toBe(400);
    expect((await post({ pool: address, bandBottom: 3, bandTop: 2 })).status).toBe(400);
    const list = await json(routes.request('/api/watchlist'));
    expect(list.entries[0]).toMatchObject({ pool: address, classification: firstRow().verdict.classification });
    const view = await json(routes.request(`/api/pool/${address}`));
    expect(view.watched).toBe(true);
    expect((await routes.request(`/api/watchlist/${address}`, { method: 'DELETE' })).status).toBe(200);
    expect((await routes.request(`/api/watchlist/${address}`, { method: 'DELETE' })).status).toBe(404);
  });

  it('rejects an oversized body', async () => {
    const res = await api().request('/api/watchlist', {
      method: 'POST',
      body: 'x'.repeat(5000),
      headers: { 'content-length': '5000' },
    });
    expect(res.status).toBe(413);
  });

  it('keeps the Syra preview off in recorded mode and on a public server', async () => {
    for (const env of [
      { CMC_MODE: 'recorded', SYRA_LP_TOKEN: 'test-token' },
      { CMC_MODE: 'keyless', SYRA_LP_TOKEN: 'test-token', PUBLIC_BASE_URL: 'https://example.com' },
    ]) {
      const routes = createRoutes(createApp(loadConfig(env)));
      expect((await json(routes.request('/api/syra/status'))).previewEnabled).toBe(false);
      expect((await routes.request('/api/syra/preview', { method: 'POST', body: '{}' })).status).toBe(404);
    }
  });

  it('streams status first, then published events', async () => {
    const own = recorded();
    const res = await createRoutes(own).request('/api/stream');
    const reader = res.body!.getReader();
    const read = async () => new TextDecoder().decode((await reader.read()).value);
    expect(await read()).toContain('event: status');
    own.hub.publish({ event: 'scan', data: { finishedAt: 'now' } });
    expect(await read()).toContain('event: scan');
    await reader.cancel();
  });
});

describe('mcp', () => {
  async function connect(options = { allowPaid: true }) {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await createMcpServer(app, options).connect(b);
    const mcp = new Client({ name: 'test', version: '1' });
    await mcp.connect(a);
    return mcp;
  }
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await (await connect()).callTool({ name, arguments: args });
    return { error: Boolean(result.isError), text: (result.content as { text: string }[])[0]!.text, result };
  };

  it('offers seven read-only tools and no paid tool by default', async () => {
    const { tools } = await (await connect()).listTools();
    expect(tools).toHaveLength(7);
    expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
    expect(tools.map((tool) => tool.name).join()).not.toMatch(/confirm|open|close|withdraw|swap|cashout|paid/);
  });

  it('states the data label and filters by classification', async () => {
    const { text, result } = await call('lp_radar_scan', { classification: 'FRENZY' });
    expect(text).toContain('RECORDED');
    const data = result.structuredContent as { rows: Scan['rows']; receipts: unknown[] };
    expect(data.rows.every((row) => row.verdict.classification === 'FRENZY')).toBe(true);
    expect(data.receipts.length).toBeGreaterThan(0);
  });

  it.each(['lp_repeat_lps', 'lp_market_regime'])('%s answers with a label', async (name) => {
    expect((await call(name)).text).toContain('RECORDED');
  });

  it('reports and plans one pool', async () => {
    const pool = firstRow().pool.address;
    expect((await call('lp_pool_report', { pool })).text).toContain(firstRow().verdict.classification);
    expect((await call('lp_plan', { pool })).error).toBe(false);
  });

  it('returns an error for a bad address', async () => {
    expect((await call('lp_pool_report', { pool: '0'.repeat(40) })).error).toBe(true);
  });

  it('returns receipts by id', async () => {
    const id = firstRow().pool.receiptIds[0]!;
    const { result } = await call('lp_receipts', { ids: [id] });
    expect((result.structuredContent as { receipts: { id: string }[] }).receipts[0]!.id).toBe(id);
    expect((await call('lp_receipts')).text).toBe('20 receipts.');
  });

  it('labels replayed events as recorded', async () => {
    expect((await call('lp_watch')).text).toMatch(/^recorded/);
    expect(app.live.events.length).toBeGreaterThan(0);
    expect(app.live.events.every((event) => event.source === 'RECORDED')).toBe(true);
  });

  it('answers over HTTP without a paid tool', async () => {
    const res = await createRoutes(app).request('/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect((await json(res)).result.tools).toHaveLength(7);
  });
});

describe('live layer', () => {
  afterEach(() => vi.useRealTimers());

  it('does not repeat an event it has already seen', () => {
    const own = recorded();
    const event = makeEvent({ id: 'same' });
    own.live.ingest(event, 'POLLING');
    own.live.ingest(event, 'POLLING');
    expect(own.live.events).toHaveLength(1);
  });

  it('keeps dust out of the feed but still counts it', () => {
    const own = recorded();
    const before = own.live.events.length;
    own.live.ingest(makeEvent({ id: 'dust', usd: 0.4 }), 'POLLING');
    own.live.ingest(makeEvent({ id: 'real', usd: 250 }), 'POLLING');
    expect(own.live.events.length - before).toBe(1);
    expect(own.live.events[0]?.id).toBe('real');
  });

  it('normalises the documented WebSocket liquidity keys', () => {
    const frame = {
      channel: 'onchain@liquidity_event',
      params: { address: 'tok' },
      data: { tp: 'remove', vu: '-5', ma: 'w', tx: 't', lgid: '1', t0a: 'tok', t1a: SOL, ts: 5 },
      ts: 9,
      receipt: { id: 'r1' },
    } as unknown as Parameters<typeof normaliseLiquidity>[0];
    expect(normaliseLiquidity(frame)).toMatchObject({ id: 't:1', usd: 5, quote: SOL, type: 'remove', ts: 5 });
    expect(normaliseLiquidity({ ...frame, data: { tp: 'swap', vu: 1 } })).toBeNull();
    expect(poolWindows({ ...frame, data: { pa: 'p', '1h': { bvu: 1, svu: 2 }, '24h': { bvu: 10 } } })).toEqual({
      pool: 'p',
      hour: 3,
      day: 10,
    });
    expect(poolWindows({ ...frame, data: {} })).toBeNull();
  });

  it('reads every data frame of the real WebSocket transcript', () => {
    const frames = readFileSync('tests/fixtures/session/ws-transcript.jsonl', 'utf8')
      .trim()
      .split('\n')
      .map(
        (line) => (JSON.parse(line) as { frame: Parameters<typeof normaliseLiquidity>[0] & { type?: string } }).frame,
      )
      .filter((frame) => frame.type === 'data')
      .map((frame) => ({ ...frame, receipt: { id: 'rw' } }) as typeof frame);
    const liquidity = frames.filter((frame) => frame.channel === 'onchain@liquidity_event');
    expect(liquidity.length).toBeGreaterThan(0);
    for (const frame of liquidity) {
      const event = normaliseLiquidity(frame)!;
      expect(event.usd).toBeGreaterThanOrEqual(0);
      expect(event.maker).not.toBe('');
      expect(event.token).not.toBe(event.quote);
      expect(event.quote).not.toBe('');
    }
    // CMC sent $0 volume with active traders on each of these, so none may count as a reading.
    const metrics = frames.filter((frame) => frame.channel === 'onchain@pool_metric');
    expect(metrics.length).toBeGreaterThan(0);
    expect(metrics.map(poolWindows).filter(Boolean)).toEqual([]);
  });

  it('shows the recorded WebSocket events newest first, with symbols', () => {
    const times = app.live.events.map((event) => event.ts);
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(times[0]).toBeGreaterThan(Date.parse('2026-12-03T04:35:00Z'));
    expect(app.live.events.filter((event) => event.symbol === '?')).toEqual([]);
  });

  it('turns a constructed WebSocket remove into an LP exodus alert', () => {
    const own = recorded();
    const row = firstRow();
    own.radar.latest = () => scan;
    own.live.refresh();
    own.live.alerts.length = 0;
    const frame = {
      channel: 'onchain@liquidity_event',
      params: { address: row.pool.target.address },
      data: {
        tp: 'remove',
        vu: row.pool.liquidity.value,
        ma: 'someone',
        tx: 'constructed',
        lgid: '1',
        t0a: row.pool.target.address,
        t1a: row.pool.quote.address,
      },
      ts: Date.parse('2026-12-03T04:00:00Z'),
      receipt: { id: 'r1' },
    };
    (own.live as unknown as { onFrameData(value: unknown): void }).onFrameData(frame);
    expect(own.live.events[0]).toMatchObject({ source: 'LIVE', type: 'remove' });
    expect(own.live.alerts.map((alert) => alert.type)).toContain('LP_EXODUS');
  });

  it('polls on keyless and says so', async () => {
    vi.useFakeTimers();
    const transport: Transport = { kind: 'live', send: async () => ({ status: 200, text: ok([]) }) };
    const config = loadConfig({ CMC_MODE: 'keyless' });
    const cmc = new CmcClient({ transport, budget: new Budget(null, 10, 10) });
    const list = new Watchlist(null);
    const live = new LiveLayer(new Radar(cmc, config), config, new Hub(), list);
    expect(live.status().mode).toBe('off');
    live.start();
    expect(live.status()).toMatchObject({ mode: 'polling (keyless)', state: 'polling' });
    live.stop();
  });
});

describe('after the hackathon key goes back to Basic', () => {
  it('stops streaming, polls the top scan pools keyless and says why', async () => {
    const transport: Transport = { kind: 'live', send: async () => ({ status: 200, text: ok({ lcs: [] }) }) };
    const config = loadConfig({ CMC_PRO_API_KEY: 'k' });
    const cmc = new CmcClient({ transport, apiKey: 'k', budget: new Budget(null, 10, 10) });
    const live = new LiveLayer(new Radar(cmc, config), config, new Hub(), new Watchlist(null));
    cmc.onRetire = (reason) => live.retire(reason);
    live['mode'] = 'websocket';
    live['pools'] = [{ pool: 'p1', token: 't1', quote: 'q', symbol: 'T1', liquidityUsd: 1 }];
    cmc.retireKey('test downgrade');
    expect(live.status()).toMatchObject({ mode: 'polling (keyless)', lastError: 'test downgrade' });
    await live.poll();
    expect(cmc.receipts.latest(5).map((receipt) => receipt.params.address)).toContain('t1');
    live.stop();
  });

  it('falls back to keyless polling when CMC rejects the key', async () => {
    const transport: Transport = {
      kind: 'live',
      send: async (_request, _base, key) =>
        key ? { status: 401, text: fail('1001', 'invalid key') } : { status: 200, text: ok({ lcs: [] }) },
    };
    const config = loadConfig({ CMC_PRO_API_KEY: 'k' });
    const cmc = new CmcClient({ transport, apiKey: 'k', budget: new Budget(null, 10, 10) });
    const live = new LiveLayer(new Radar(cmc, config), config, new Hub(), new Watchlist(null));
    cmc.onRetire = (reason) => live.retire(reason);
    live['mode'] = 'websocket';
    await cmc.call(ENDPOINTS.fearGreed, { schema: z.unknown() });
    expect(cmc.degraded?.reason).toBe('invalid key');
    expect(live.status()).toMatchObject({ mode: 'polling (keyless)', state: 'polling', lastError: 'invalid key' });
    live.stop();
  });

  it('reports the meme 403 as a plan limit, not a blocked endpoint', () => {
    const app = createApp(loadConfig({ CMC_MODE: 'keyless' }));
    app.cmc['planBlocked'].set('meme', { until: Date.now() + 60_000, message: 'HTTP 403' });
    app.cmc['planBlocked'].set('trending', { until: Date.now() + 60_000, message: 'HTTP 403' });
    const info = modeInfo(app);
    expect(info.blocked).toEqual([{ endpoint: 'trending', reason: 'HTTP 403' }]);
    expect(info.planLimits).toEqual([
      { endpoint: 'meme', reason: 'HTTP 403', note: 'Context tag only. It never changes a class.' },
    ]);
  });

  it('labels the API and the banner data honestly', () => {
    const app = createApp(
      loadConfig({ CMC_PRO_API_KEY: 'k', CMC_KEY_UNTIL: '2026-12-10T00:00:00Z' }, Date.parse('2026-12-11T00:00:00Z')),
    );
    expect(modeInfo(app)).toMatchObject({ mode: 'keyless', retired: { reason: expect.stringContaining('passed') } });
    expect(modeInfo(app).label).toContain('went back to Basic');
  });
});

describe('radar memory', () => {
  it('drops expired token reports on write, keeps at most 80 and reports sizes', async () => {
    let now = Date.parse('2026-12-03T00:00:00Z');
    const transport: Transport = { kind: 'live', send: async () => ({ status: 400, text: fail('400', 'bad') }) };
    const cmc = new CmcClient({ transport, budget: new Budget(null, 10, 10), now: () => now });
    cmc['limiter'].configure(20, 0);
    const radar = new Radar(cmc, loadConfig({ CMC_MODE: 'keyless' }));
    const load = (token: string) => radar['tokenData']('solana', 'meteora-dlmm', token);
    await load('old');
    now += 30 * 60_000;
    await load('new');
    expect([...radar['tokens'].keys()]).toEqual(['solana:meteora-dlmm:new']);
    for (let n = 0; n < 85; n++) await load(`t${n}`);
    expect(radar['tokens'].size).toBe(80);
    expect(radar.memoryLine()).toMatch(/^Scan memory: heapUsed=\d+MB rss=\d+MB cache=0 tokens=80 receipts=\d+$/);
  });

  it('calls onScan after a finished scan', async () => {
    const fresh = recorded();
    const onScan = vi.fn();
    fresh.radar.onScan = onScan;
    const result = await fresh.radar.scan();
    expect(onScan).toHaveBeenCalledExactlyOnceWith(result);
  });
});

describe('a failing upstream', () => {
  it('reports the scan failure and can run again', async () => {
    const transport: Transport = { kind: 'live', send: async () => ({ status: 400, text: fail('400', 'bad') }) };
    const config = loadConfig({ CMC_MODE: 'keyless' });
    const radar = new Radar(new CmcClient({ transport, budget: new Budget(null, 10, 10) }), config);
    await expect(radar.scan()).rejects.toThrow();
    expect(radar.progress).toMatchObject({ running: false, step: 'failed' });
    await expect(radar.scan()).rejects.toThrow();
  });

  it('says keyless when there is no key', () => {
    const base = createApp(loadConfig({ CMC_MODE: 'keyless' }));
    expect(modeInfo(base)).toMatchObject({ mode: 'keyless' });
    expect(modeInfo(base).label).toContain('Startup features are off');
  });

  it('documents each endpoint and channel it uses', () => {
    for (const endpoint of Object.values(ENDPOINTS)) expect(endpoint.path).toMatch(/^\/v\d\//);
    expect(Object.keys(WS_CHANNELS).length).toBeGreaterThan(0);
  });
});
