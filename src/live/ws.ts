import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { excerptOf, sha256 } from '../cmc/receipts.js';
import type { Config } from '../config.js';
import { CHAINS, getChain } from '../config.js';
import { RecentSet, CmcStream, type DataFrame, type Subscription } from '../cmc/ws.js';
import type { Radar, Scan } from '../core/radar.js';
import type { LpEvent } from '../core/types.js';
import { AlertEngine, type Alert, type AlertPool } from './alerts.js';
import { MIN_EVENT_USD } from '../core/enrich.js';
import { POLL_MS, POLL_TOKENS, pollOnce } from './poller.js';
import type { Hub } from './sse.js';
import type { Watchlist } from './watchlist.js';

const TOP_POOLS = 20;
const HISTORY = 300;
/** Poll results overlap, and old rows are not "live". */
const POLL_FRESH_MS = 30 * 60_000;

export type LiveMode = 'websocket' | 'polling (Basic)' | 'polling (keyless)' | 'recorded' | 'off';

const asNumber = (value: unknown): number | null => {
  const parsed = Number(value);
  return value !== null && value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : null;
};

/** WebSocket rows use other short keys than REST: vu/ma/tx here, tu/m/txn there. */
export function normaliseLiquidity(frame: DataFrame): LpEvent | null {
  const d = frame.data;
  const type = d.tp;
  const usd = asNumber(d.vu);
  if ((type !== 'add' && type !== 'remove' && type !== 'migrate') || usd === null) return null;
  const token = String(frame.params.address ?? '');
  const t0 = String(d.t0a ?? '');
  return {
    id: `${String(d.tx ?? '')}:${String(d.lgid ?? '')}`,
    ts: asNumber(d.ts) ?? frame.ts,
    type,
    token,
    quote: t0 === token ? String(d.t1a ?? '') : t0,
    usd: Math.abs(usd),
    maker: String(d.ma ?? ''),
    tx: String(d.tx ?? ''),
    receiptId: frame.receipt.id,
  };
}

export function poolWindows(frame: DataFrame): { pool: string; hour: number; day: number } | null {
  const window = (name: string): number | null => {
    const raw = frame.data[name] as Record<string, unknown> | undefined;
    const buys = asNumber(raw?.bvu);
    const sells = asNumber(raw?.svu);
    if (buys === null && sells === null) return null;
    const total = (buys ?? 0) + (sells ?? 0);
    // Real frames report $0 next to thousands of traders. That is missing data, not a quiet pool.
    return total === 0 && (asNumber(raw?.ut) ?? 0) > 0 ? null : total;
  };
  const pool = String(frame.data.pa ?? frame.params.pool_address ?? '');
  const hour = window('1h');
  const day = window('24h');
  return pool && hour !== null && day !== null ? { pool, hour, day } : null;
}

export interface LiveStatus {
  mode: LiveMode;
  state: string;
  subscriptions: number;
  serverSubscriptions: number;
  frames: number;
  lastError: string | null;
  note: string;
}

export class LiveLayer {
  readonly alerts: Alert[] = [];
  readonly events: (LpEvent & { source: Alert['source']; repeat: boolean; symbol: string })[] = [];
  private readonly engine: AlertEngine;
  private streams: CmcStream[] = [];
  private subs = new Map<string, { sub: Subscription; stream: CmcStream }>();
  private readonly recent = new RecentSet();
  private repeat = new Set<string>();
  private symbols = new Map<string, string>();
  private pools: AlertPool[] = [];
  private pollTimer: NodeJS.Timeout | null = null;
  private polling = false;
  private frames = 0;
  private mode: LiveMode = 'off';
  private lastError: string | null = null;
  onFrame: ((text: string) => void) | undefined;

  constructor(
    private readonly radar: Radar,
    private readonly config: Config,
    private readonly hub: Hub,
    private readonly watchlist: Watchlist,
  ) {
    this.engine = new AlertEngine((alert) => {
      this.alerts.unshift(alert);
      this.alerts.length = Math.min(this.alerts.length, HISTORY);
      this.hub.publish({ event: 'alert', data: alert });
    });
  }

  start(): void {
    if (this.radar.cmc.recorded) this.mode = 'recorded';
    else if (this.config.mode === 'keyed' && this.config.apiKey) this.startStreams(this.config.apiKey);
    else this.startPolling('polling (keyless)');
  }

  stop(): void {
    for (const stream of this.streams) stream.stop();
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  private startStreams(apiKey: string): void {
    this.mode = 'websocket';
    for (let i = 0; i < 2; i++) {
      const stream = new CmcStream({
        apiKey,
        budget: this.radar.cmc.budget,
        receipts: this.radar.cmc.receipts,
        onFrame: (text) => {
          this.frames += 1;
          this.onFrame?.(text);
        },
      });
      stream.on('data', (frame: DataFrame) => this.onFrameData(frame));
      stream.on('state', () => this.publishStatus());
      stream.on('fatal', (message: string) => this.fallBack(message));
      this.streams.push(stream);
    }
    this.refresh();
  }

  /** Plan or auth error: the key is Basic again (or gone), so poll instead. */
  private fallBack(message: string): void {
    if (this.mode !== 'websocket') return;
    this.lastError = message;
    this.stopStreams();
    // 1006 means the key no longer has Startup. Put it aside so REST stops spending its Basic credits too.
    if (message.startsWith('1006')) {
      this.radar.cmc.retireKey(`the CMC WebSocket answered "${message}", so the key lost Startup access`);
    }
    if (this.mode === 'websocket') this.startPolling('polling (Basic)');
  }

  /** The client put the key aside: stop streaming and poll the keyless API. The client keeps the reason for the API. */
  retire(): void {
    if (this.mode === 'recorded' || this.mode === 'polling (keyless)') return;
    this.lastError = null;
    this.stopStreams();
    this.startPolling('polling (keyless)');
  }

  private stopStreams(): void {
    for (const stream of this.streams) stream.stop();
    this.streams = [];
    this.subs.clear();
  }

  private startPolling(mode: LiveMode): void {
    this.mode = mode;
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => void this.poll(), POLL_MS);
    this.pollTimer.unref?.();
    this.publishStatus();
    void this.poll();
  }

  async poll(): Promise<void> {
    // Watchlist first, then the top pools of the last scan, so the page has events with an empty watchlist.
    const watched = this.watchlist.list().filter((entry) => entry.chain === 'solana');
    const seen = new Set(watched.map((entry) => entry.token));
    const fromScan = this.pools
      .filter((pool) => !seen.has(pool.token) && seen.add(pool.token))
      .map((pool) => ({
        pool: pool.pool,
        chain: 'solana',
        token: pool.token,
        quote: pool.quote,
        symbol: pool.symbol,
        addedAt: '',
      }));
    const entries = [...watched, ...fromScan];
    if (this.polling || entries.length === 0) return;
    this.polling = true;
    try {
      await pollOnce(this.radar.cmc, getChain('solana'), entries, {
        onEvent: (event) => {
          if (event.ts >= this.radar.cmc.clock() - POLL_FRESH_MS) this.ingest(event, 'POLLING');
        },
        onPrice: (token, price, receiptId) => this.onPrice(token, price, this.radar.cmc.clock(), 'POLLING', receiptId),
        onError: (message) => {
          this.lastError = message;
        },
      });
    } finally {
      this.polling = false;
      this.publishStatus();
    }
  }

  /** Called after every scan and every watchlist change. */
  refresh(): void {
    const scan = this.radar.latest('solana', 'meteora-dlmm');
    if (scan) {
      this.repeat = new Set(scan.repeatLps.map((lp) => lp.wallet));
      this.engine.setRepeatLps(this.repeat);
      this.symbols = new Map(scan.rows.map((row) => [row.pool.target.address, row.pool.target.symbol]));
    }
    this.pools = this.buildPools(scan);
    this.engine.setPools(this.pools);
    if (this.mode === 'websocket') this.syncSubscriptions();
    if (this.mode === 'recorded' && scan && this.events.length === 0) this.replayRecorded(scan);
    this.publishStatus();
  }

  private buildPools(scan: Scan | null): AlertPool[] {
    const pools = new Map<string, AlertPool>();
    for (const row of scan?.rows.filter((item) => item.enrichment).slice(0, TOP_POOLS) ?? []) {
      pools.set(row.pool.address, {
        pool: row.pool.address,
        token: row.pool.target.address,
        quote: row.pool.quote.address,
        symbol: row.pool.target.symbol,
        liquidityUsd: row.pool.liquidity.value,
      });
    }
    for (const entry of this.watchlist.list()) {
      const row = scan?.rows.find((item) => item.pool.address === entry.pool);
      pools.set(entry.pool, {
        pool: entry.pool,
        token: entry.token,
        quote: entry.quote,
        symbol: entry.symbol,
        liquidityUsd: row?.pool.liquidity.value ?? null,
        bandBottom: entry.bandBottom,
        bandTop: entry.bandTop,
      });
    }
    return [...pools.values()];
  }

  private syncSubscriptions(): void {
    const platform = (CHAINS.solana as { platformId: number }).platformId;
    const wanted = new Map<string, Subscription>();
    const want = (sub: Subscription) => wanted.set(JSON.stringify(sub), sub);
    const watched = new Set(this.watchlist.list().map((entry) => entry.pool));
    // Watchlist first, so the caps never drop a user's own pool.
    const ordered = [...this.pools].sort((a, b) => Number(watched.has(b.pool)) - Number(watched.has(a.pool)));
    for (const pool of ordered) {
      want({ channel: 'onchain@liquidity_event', params: { platform_id: platform, address: pool.token } });
      want({ channel: 'onchain@pool_metric', params: { platform_id: platform, pool_address: pool.pool } });
      if (pool.bandBottom !== undefined) {
        want({ channel: 'onchain@kline', params: { platform_id: platform, address: pool.token, interval: '1m' } });
      }
    }
    for (const [key, { sub, stream }] of this.subs) {
      if (!wanted.has(key)) {
        stream.unsubscribe(sub);
        this.subs.delete(key);
      }
    }
    for (const [key, sub] of wanted) {
      if (this.subs.has(key)) continue;
      const stream = this.streams.find((candidate) => candidate.subscribe(sub));
      if (stream) this.subs.set(key, { sub, stream });
    }
    for (const stream of this.streams) if (stream.size > 0) stream.start();
  }

  private onFrameData(frame: DataFrame): void {
    if (frame.channel === 'onchain@liquidity_event') {
      const event = normaliseLiquidity(frame);
      if (event) this.ingest(event, 'LIVE');
    } else if (frame.channel === 'onchain@pool_metric') {
      const windows = poolWindows(frame);
      if (!windows) return;
      this.engine.onPoolVolume(windows.pool, windows.hour, windows.day, frame.ts, 'LIVE', [frame.receipt.id]);
      this.hub.publish({ event: 'metric', data: { ...windows, ts: frame.ts, receiptId: frame.receipt.id } });
    } else if (frame.channel === 'onchain@kline') {
      const close = asNumber(frame.data.c);
      if (close !== null) this.onPrice(String(frame.params.address ?? ''), close, frame.ts, 'LIVE', frame.receipt.id);
    }
  }

  private onPrice(token: string, price: number, ts: number, source: Alert['source'], receiptId: string): void {
    this.engine.onPrice(token, price, ts, source, [receiptId]);
    this.hub.publish({ event: 'price', data: { token, price, ts, receiptId } });
  }

  ingest(event: LpEvent, source: Alert['source']): void {
    if (!this.recent.add(event.id)) return;
    const symbol =
      this.symbols.get(event.token) ?? this.pools.find((pool) => pool.token === event.token)?.symbol ?? '?';
    this.engine.onLpEvent(event, source);
    // Dust moves still count toward alerts, but the feed shows what the pool pages show: $100 and up.
    if (event.usd < MIN_EVENT_USD) return;
    const item = { ...event, source, repeat: this.repeat.has(event.maker), symbol };
    this.events.unshift(item);
    this.events.length = Math.min(this.events.length, HISTORY);
    this.hub.publish({ event: 'lp', data: item });
  }

  /** Offline demo: run the recorded REST events through the same alert code, in event order. */
  private replayRecorded(scan: Scan): void {
    const events = [...scan.events];
    const transcript = join(this.config.recordedDir, 'ws-transcript.jsonl');
    if (existsSync(transcript)) {
      for (const line of readFileSync(transcript, 'utf8').split('\n')) {
        const frame = this.recordedFrame(line);
        const event = frame ? normaliseLiquidity(frame) : null;
        if (event) events.push(event);
      }
    }
    for (const event of events.sort((a, b) => a.ts - b.ts)) this.ingest(event, 'RECORDED');
  }

  private recordedFrame(line: string): DataFrame | null {
    if (!line.trim()) return null;
    const raw = JSON.parse(line) as { receivedAt: string; frame: Record<string, unknown> };
    if (raw.frame.type !== 'data' || raw.frame.channel !== 'onchain@liquidity_event') return null;
    const text = JSON.stringify(raw.frame);
    const receipts = this.radar.cmc.receipts;
    const receipt = receipts.add({
      id: receipts.nextId(),
      endpoint: String(raw.frame.channel),
      method: 'WS',
      params: raw.frame.params as Record<string, unknown>,
      mode: 'ws',
      httpStatus: 101,
      cmcStatus: null,
      fetchedAt: raw.receivedAt,
      latencyMs: 0,
      cache: 'recorded',
      sha256: sha256(text),
      excerpt: excerptOf(text),
    });
    return {
      channel: String(raw.frame.channel),
      params: raw.frame.params as Record<string, unknown>,
      data: raw.frame.data as Record<string, unknown>,
      ts: Number(raw.frame.ts),
      receipt,
    };
  }

  /** Changes whenever the answer of /api/live would change. */
  get version(): string {
    return JSON.stringify([this.events[0]?.id, this.alerts[0]?.id, this.status()]);
  }

  private publishStatus(): void {
    this.hub.publish({ event: 'status', data: this.status() });
  }

  status(): LiveStatus {
    const notes: Record<LiveMode, string> = {
      websocket: 'Streaming from the CMC WebSocket.',
      'polling (Basic)': `Polling liquidity-change/list every 60 s for up to ${POLL_TOKENS} tokens (watchlist first, then the top scan pools). The WebSocket needs Startup.`,
      'polling (keyless)': `Polling CMC's keyless liquidity-change/list every 60 s for up to ${POLL_TOKENS} tokens (watchlist first, then the top scan pools). The WebSocket needs a Startup key.`,
      recorded:
        'Recorded CMC liquidity events, REST and any WebSocket transcript, replayed through the alert rules. Not live.',
      off: 'The live layer is not running.',
    };
    return {
      mode: this.mode,
      state: this.streams.map((stream) => stream.state).join(', ') || (this.pollTimer ? 'polling' : 'idle'),
      subscriptions: this.subs.size,
      serverSubscriptions: this.streams.reduce((sum, stream) => sum + stream.subCount, 0),
      frames: this.frames,
      lastError: this.lastError ?? this.streams.map((stream) => stream.lastError).find(Boolean) ?? null,
      note: notes[this.mode],
    };
  }
}
