import { EventEmitter } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Budget } from '../src/cmc/budget.js';
import { ReceiptStore } from '../src/cmc/receipts.js';
import {
  backoffMs,
  CmcStream,
  MAX_SUBS_PER_CONNECTION,
  RecentSet,
  subscribeFrame,
  type DataFrame,
  type SocketLike,
} from '../src/cmc/ws.js';
import { AlertEngine, type Alert, type AlertPool } from '../src/live/alerts.js';
import { pollOnce } from '../src/live/poller.js';
import { Hub } from '../src/live/sse.js';
import { watchInput, Watchlist } from '../src/live/watchlist.js';
import { normaliseLiquidity, poolWindows } from '../src/live/ws.js';
import { getChain } from '../src/config.js';
import { HOUR, NOW, SOL, client, makeEvent, ok } from './helpers.js';
// Constructed from the CMC WebSocket docs examples. A real transcript needs a Startup key.
import frames from './fixtures/ws-frames.constructed.json' with { type: 'json' };

class FakeSocket extends EventEmitter {
  sent: Record<string, unknown>[] = [];
  closed = false;
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close() {
    this.closed = true;
    this.emit('close');
  }
  terminate() {
    this.close();
  }
  push(frame: unknown) {
    this.emit('message', typeof frame === 'string' ? frame : JSON.stringify(frame));
  }
}

const KEY = ['stream', 'unit', 'key'].join('-');
function stream(wsCap = 100) {
  const sockets: FakeSocket[] = [];
  const budget = new Budget(null, 1000, wsCap);
  const receipts = new ReceiptStore();
  const data: DataFrame[] = [];
  const s = new CmcStream({
    apiKey: KEY,
    budget,
    receipts,
    random: () => 0,
    connect: () => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket as unknown as SocketLike;
    },
  });
  s.on('data', (frame: DataFrame) => data.push(frame));
  return { s, sockets, budget, receipts, data };
}
const sub = (address: string) => ({ channel: 'onchain@liquidity_event', params: { platform_id: 16, address } });

describe('WebSocket client', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('builds the documented subscribe frame', () => {
    expect(JSON.parse(subscribeFrame(5, sub('T')))).toEqual({
      id: 5,
      method: 'subscribe',
      channel: 'onchain@liquidity_event',
      params: { platform_id: 16, address: ['T'] },
    });
    expect(
      JSON.parse(subscribeFrame(1, { channel: 'onchain@pool_metric', params: { platform_id: 16, pool_address: 'P' } }))
        .params,
    ).toEqual({ platform_id: 16, pool_address: ['P'] });
  });

  it('subscribes on open and resubscribes after a reconnect', () => {
    const { s, sockets } = stream();
    s.subscribe(sub('A'));
    s.start();
    sockets[0]?.emit('open');
    expect(sockets[0]?.sent.map((f) => f.method)).toEqual(['subscribe']);
    s.subscribe(sub('B'));
    sockets[0]?.emit('close');
    expect(s.state).toBe('waiting');
    vi.advanceTimersByTime(1000);
    sockets[1]?.emit('open');
    expect(sockets[1]?.sent).toHaveLength(2);
    s.stop();
  });

  it('counts every frame as credits and makes a receipt for data', () => {
    const { s, sockets, budget, receipts, data } = stream();
    s.start();
    sockets[0]?.emit('open');
    for (const frame of frames) sockets[0]?.push(frame);
    sockets[0]?.push('not json');
    expect(budget.usage().wsMessages).toBe(frames.length + 1);
    expect(data.map((f) => f.channel)).toEqual([
      'onchain@liquidity_event',
      'onchain@liquidity_event',
      'onchain@liquidity_event',
      'onchain@pool_metric',
      'onchain@kline',
    ]);
    expect(receipts.get(data[0]?.receipt.id ?? '')?.mode).toBe('ws');
    expect(s.subCount).toBe(1);
    s.stop();
  });

  it('pings on the welcome interval, at most every 20 seconds', () => {
    const { s, sockets } = stream();
    s.start();
    sockets[0]?.emit('open');
    sockets[0]?.push({ type: 'welcome', ping_interval_ms: 10_000 });
    vi.advanceTimersByTime(10_000);
    expect(sockets[0]?.sent.at(-1)?.method).toBe('ping');
    s.stop();
  });

  it('drops a link that has gone silent', () => {
    const { s, sockets } = stream();
    s.start();
    sockets[0]?.emit('open');
    vi.advanceTimersByTime(100_000);
    expect(sockets[0]?.closed).toBe(true);
    s.stop();
  });

  it('stops for good on a plan error and hides the key', () => {
    const { s, sockets } = stream();
    const fatal: string[] = [];
    s.on('fatal', (m: string) => fatal.push(m));
    s.start();
    sockets[0]?.emit('open');
    sockets[0]?.push({ type: 'error', status: { error_code: '1006', error_message: `no plan for ${KEY}` } });
    expect(fatal[0]).toBe('1006 no plan for [REDACTED]');
    vi.advanceTimersByTime(600_000);
    expect(sockets).toHaveLength(1);
  });

  it('survives a non-fatal error frame and a socket error', () => {
    const { s, sockets } = stream();
    s.start();
    sockets[0]?.emit('open');
    sockets[0]?.push({ type: 'error', status: { error_code: '2401', error_message: 'Missing param' } });
    expect(s.lastError).toBe('2401 Missing param');
    sockets[0]?.emit('error', new Error(`bad ${KEY}`));
    expect(s.lastError).not.toContain(KEY);
    expect(s.state).toBe('open');
    s.stop();
  });

  it('closes when the credit cap is reached and does not open above it', () => {
    const { s, sockets } = stream(0.05);
    s.start();
    sockets[0]?.emit('open');
    sockets[0]?.push({ type: 'pong' });
    sockets[0]?.push({ type: 'pong' });
    expect(sockets[0]?.closed).toBe(true);
    expect(s.lastError).toMatch(/cap/);
    const other = stream(0);
    other.s.start();
    expect(other.sockets).toHaveLength(0);
    s.stop();
    other.s.stop();
  });

  it('refuses more than 100 subscriptions and dedupes', () => {
    const { s } = stream();
    for (let i = 0; i < MAX_SUBS_PER_CONNECTION; i++) expect(s.subscribe(sub(`T${i}`))).toBe(true);
    expect(s.subscribe(sub('T1'))).toBe(true);
    expect(s.subscribe(sub('extra'))).toBe(false);
    expect(s.size).toBe(100);
  });

  it('unsubscribes with the same params', () => {
    const { s, sockets } = stream();
    s.subscribe(sub('A'));
    s.start();
    sockets[0]?.emit('open');
    s.unsubscribe(sub('A'));
    expect(sockets[0]?.sent.at(-1)).toMatchObject({ method: 'unsubscribe', params: { address: ['A'] } });
    s.unsubscribe(sub('A'));
    expect(sockets[0]?.sent).toHaveLength(2);
    s.stop();
  });

  it('backs off with jitter up to a minute', () => {
    expect([backoffMs(0, () => 0), backoffMs(0, () => 1), backoffMs(3, () => 1), backoffMs(99, () => 1)]).toEqual([
      500, 1000, 8000, 60_000,
    ]);
  });

  it('remembers a bounded number of ids', () => {
    const set = new RecentSet(2);
    expect([set.add('a'), set.add('a'), set.add('b'), set.add('c'), set.add('a')]).toEqual([
      true,
      false,
      true,
      true,
      true,
    ]);
  });
});

describe('frame normalising', () => {
  const frame = (index: number) => ({ ...(frames[index] as object), receipt: { id: 'w1' } }) as unknown as DataFrame;
  it('maps the WebSocket short keys (vu, ma, tx) to an LP event', () => {
    expect(normaliseLiquidity(frame(2))).toMatchObject({
      id: 'sig1:12',
      type: 'add',
      usd: 49.84709760712249,
      maker: 'wallet1',
      token: 'tokenA',
      quote: SOL,
      receiptId: 'w1',
    });
    expect(normaliseLiquidity(frame(4))).toMatchObject({ type: 'remove', usd: 25000 });
  });
  it('gives the doubled push the same id', () => {
    expect(normaliseLiquidity(frame(2))?.id).toBe(normaliseLiquidity(frame(3))?.id);
  });
  it('drops unknown types', () => {
    expect(normaliseLiquidity({ ...frame(2), data: { tp: 'x', vu: 1 } })).toBeNull();
    expect(normaliseLiquidity({ ...frame(2), data: { tp: 'add' } })).toBeNull();
  });
  it('sums pool windows', () => {
    expect(poolWindows(frame(5))).toEqual({ pool: 'pool1', hour: 9000, day: 48_000 });
    expect(poolWindows({ ...frame(5), data: {} })).toBeNull();
  });
});

describe('alerts', () => {
  const pool: AlertPool = {
    pool: 'pool1',
    token: 'tokenA',
    quote: SOL,
    symbol: 'RUN',
    liquidityUsd: 100_000,
    bandBottom: 0.5,
  };
  function engine(pools = [pool]) {
    const fired: Alert[] = [];
    const e = new AlertEngine((alert) => fired.push(alert));
    e.setPools(pools);
    e.setRepeatLps(['r1', 'r2']);
    return { e, fired };
  }

  it('fires LP_EXODUS at 20% of liquidity within 15 minutes', () => {
    const { e, fired } = engine();
    e.onLpEvent(makeEvent({ type: 'remove', usd: 10_000, ts: NOW }), 'LIVE');
    expect(fired).toHaveLength(0);
    e.onLpEvent(makeEvent({ type: 'remove', usd: 10_000, ts: NOW + 60_000 }), 'LIVE');
    expect(fired[0]).toMatchObject({ type: 'LP_EXODUS', pool: 'pool1', source: 'LIVE' });
    expect(fired[0]?.receiptIds).toHaveLength(2);
    expect(fired[0]?.exitPlan.length).toBeGreaterThan(20);
  });
  it('does not add up removes outside the window', () => {
    const { e, fired } = engine();
    e.onLpEvent(makeEvent({ type: 'remove', usd: 15_000, ts: NOW }), 'LIVE');
    e.onLpEvent(makeEvent({ type: 'remove', usd: 15_000, ts: NOW + 16 * 60_000 }), 'LIVE');
    expect(fired).toHaveLength(0);
  });
  it('fires on net repeat-LP removes, but not when they add it back', () => {
    const a = engine();
    a.e.onLpEvent(makeEvent({ type: 'remove', usd: 6000, maker: 'r1' }), 'LIVE');
    expect(a.fired[0]?.message).toContain('repeat LPs removed');
    const b = engine();
    b.e.onLpEvent(makeEvent({ usd: 5000, maker: 'r1' }), 'LIVE');
    b.e.onLpEvent(makeEvent({ type: 'remove', usd: 6000, maker: 'r1' }), 'LIVE');
    expect(b.fired).toHaveLength(0);
  });
  it('compares with all watched pools of the same token and quote', () => {
    const { e, fired } = engine([pool, { ...pool, pool: 'pool2', liquidityUsd: 900_000 }]);
    e.onLpEvent(makeEvent({ type: 'remove', usd: 50_000 }), 'LIVE');
    expect(fired).toHaveLength(0);
    e.onLpEvent(makeEvent({ type: 'remove', usd: 160_000 }), 'LIVE');
    expect(fired[0]?.pool).toBe('pool2');
  });
  it('ignores other tokens, migrations and repeated ids', () => {
    const { e, fired } = engine();
    e.onLpEvent(makeEvent({ token: 'other', type: 'remove', usd: 1e6 }), 'LIVE');
    e.onLpEvent(makeEvent({ type: 'migrate', usd: 1e6 }), 'LIVE');
    const twice = makeEvent({ type: 'remove', usd: 10_000 });
    e.onLpEvent(twice, 'LIVE');
    e.onLpEvent(twice, 'LIVE');
    expect(fired).toHaveLength(0);
  });
  it('cools down for 15 minutes per type and pool', () => {
    const { e, fired } = engine();
    for (const minute of [0, 5, 16])
      e.onLpEvent(makeEvent({ type: 'remove', usd: 30_000, ts: NOW + minute * 60_000 }), 'LIVE');
    expect(fired).toHaveLength(2);
  });
  it('fires REPEAT_LP_ADD for two different repeat LPs in 30 minutes', () => {
    const { e, fired } = engine();
    e.onLpEvent(makeEvent({ maker: 'r1', ts: NOW }), 'LIVE');
    e.onLpEvent(makeEvent({ maker: 'r1', ts: NOW + 1 }), 'LIVE');
    e.onLpEvent(makeEvent({ maker: 'x', ts: NOW + 2 }), 'LIVE');
    expect(fired).toHaveLength(0);
    e.onLpEvent(makeEvent({ maker: 'r2', ts: NOW + 20 * 60_000 }), 'LIVE');
    expect(fired.map((a) => a.type)).toEqual(['REPEAT_LP_ADD']);
  });
  it('fires FRENZY_HEAT above 3x the hourly average only', () => {
    const { e, fired } = engine();
    e.onPoolVolume('pool1', 3000, 24_000, NOW, 'LIVE', ['r']);
    e.onPoolVolume('pool1', 900, 240, NOW, 'LIVE', ['r']);
    e.onPoolVolume('unknown', 1e6, 24_000, NOW, 'LIVE', ['r']);
    expect(fired).toHaveLength(0);
    e.onPoolVolume('pool1', 3001, 24_000, NOW, 'LIVE', ['r']);
    expect(fired[0]?.type).toBe('FRENZY_HEAT');
  });
  it('fires BAND_BREAK below the band only, and only with a band', () => {
    const { e, fired } = engine([pool, { ...pool, pool: 'p2', bandBottom: undefined }]);
    e.onPrice('tokenA', 0.5, NOW, 'POLLING', ['r']);
    expect(fired).toHaveLength(0);
    e.onPrice('tokenA', 0.49, NOW, 'POLLING', ['r']);
    expect(fired.map((a) => [a.type, a.pool, a.source])).toEqual([['BAND_BREAK', 'pool1', 'POLLING']]);
  });
});

describe('polling', () => {
  it('polls at most ten tokens and checks bands', async () => {
    const entry = (i: number) => ({
      pool: `p${i}`,
      chain: 'solana',
      token: `t${i}`,
      quote: SOL,
      symbol: 's',
      bandBottom: i === 0 ? 1 : undefined,
      addedAt: '',
    });
    const { cmc, transport } = client((request) => ({
      text: request.path.includes('liquidity')
        ? ok({
            lcs: [
              {
                ts: NOW - HOUR,
                tp: 'add',
                eid: 9882,
                t0a: request.params.address,
                t1a: SOL,
                tu: 5,
                m: 'm',
                txn: 'x',
                lgid: '1',
              },
            ],
          })
        : ok([
            {
              contract_address: 'p0',
              base_asset_contract_address: 't0',
              quote_asset_contract_address: SOL,
              quote: [{ price: 0.4 }],
            },
          ]),
    }));
    const events: string[] = [];
    const prices: number[] = [];
    await pollOnce(
      cmc,
      getChain('solana'),
      Array.from({ length: 12 }, (_, i) => entry(i)),
      {
        onEvent: (event) => events.push(event.token),
        onPrice: (_, price) => prices.push(price),
        onError: () => undefined,
      },
    );
    expect(events).toHaveLength(10);
    expect(prices).toEqual([0.4]);
    expect(transport.calls).toHaveLength(11);
  });
  it('reports errors and goes on', async () => {
    const { cmc } = client(() => ({ status: 400, text: '{}' }));
    const errors: string[] = [];
    await pollOnce(
      cmc,
      getChain('solana'),
      [{ pool: 'p', chain: 'solana', token: 't', quote: SOL, symbol: 's', bandBottom: 1, addedAt: '' }],
      { onEvent: () => undefined, onPrice: () => undefined, onError: (m) => errors.push(m) },
    );
    expect(errors).toHaveLength(2);
  });
});

describe('watchlist and hub', () => {
  const entry = { pool: 'p', chain: 'solana', token: 't', quote: SOL, symbol: 's', addedAt: '' };
  it('persists and removes', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'radar-')), 'x', 'watch.json');
    new Watchlist(file).put(entry);
    const again = new Watchlist(file);
    expect(again.has('p')).toBe(true);
    expect([again.remove('p'), again.remove('p')]).toEqual([true, false]);
  });
  it('is limited to 50 pools', () => {
    const list = new Watchlist(null);
    for (let i = 0; i < 50; i++) list.put({ ...entry, pool: `p${i}` });
    expect(list.put({ ...entry, pool: 'new' })).toBe(false);
    expect(list.put({ ...entry, pool: 'p1', bandBottom: 2 })).toBe(true);
  });
  it('validates input', () => {
    const pool = SOL;
    expect(watchInput.safeParse({ pool, bandBottom: 1, bandTop: 2 }).success).toBe(true);
    for (const bad of [
      { pool: '../../etc/passwd/aaaaaaaaaaaaaaaaaaaaa' },
      { pool, bandBottom: 2, bandTop: 1 },
      { pool, bandBottom: -1 },
      { pool, chain: 'moon' },
      { pool, bandTop: Infinity },
      null,
    ]) {
      expect(watchInput.safeParse(bad).success).toBe(false);
    }
  });
  it('publishes, limits clients and survives a bad listener', () => {
    const hub = new Hub(2);
    const got: unknown[] = [];
    const off = hub.subscribe((m) => got.push(m.data));
    hub.subscribe(() => {
      throw new Error('gone');
    });
    expect(hub.subscribe(() => undefined)).toBeNull();
    hub.publish({ event: 'lp', data: 1 });
    expect([got, hub.size]).toEqual([[1], 1]);
    off?.();
    expect(hub.size).toBe(0);
  });
});
