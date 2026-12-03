import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import type { Budget } from './budget.js';
import { redact, sha256, EXCERPT_LIMIT, type Receipt, type ReceiptStore } from './receipts.js';

export const WS_URL = 'wss://pro-stream.coinmarketcap.com/v1';
export const MAX_SUBS_PER_CONNECTION = 100;

export interface Subscription {
  channel: string;
  params: Record<string, string | number>;
}

export interface DataFrame {
  channel: string;
  params: Record<string, unknown>;
  data: Record<string, unknown>;
  ts: number;
  receipt: Receipt;
}

export interface SocketLike {
  on(event: 'open' | 'close', listener: () => void): unknown;
  on(event: 'message', listener: (data: unknown) => void): unknown;
  on(event: 'error', listener: (error: Error) => void): unknown;
  send(data: string): void;
  close(): void;
  terminate?(): void;
}

export interface StreamOptions {
  apiKey: string;
  budget: Budget;
  receipts: ReceiptStore;
  connect?: () => SocketLike;
  random?: () => number;
  now?: () => number;
  onFrame?: (text: string) => void;
}

export type StreamState = 'idle' | 'connecting' | 'open' | 'waiting' | 'stopped';

const FATAL_CODES = new Set(['1001', '1002', '1003', '1004', '1006', '1007', '1010']);

export function backoffMs(attempt: number, random: () => number): number {
  const base = Math.min(60_000, 1_000 * 2 ** Math.min(attempt, 6));
  return Math.round(base / 2 + (base / 2) * random());
}

/** Subscribe params take an array on the address field; pushes echo it back as a scalar. */
export function subscribeFrame(id: number, sub: Subscription): string {
  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(sub.params)) {
    params[key] = key === 'address' || key === 'pool_address' ? [value] : value;
  }
  return JSON.stringify({ id, method: 'subscribe', channel: sub.channel, params });
}

const subKey = (sub: Subscription) =>
  `${sub.channel}|${Object.entries(sub.params)
    .sort()
    .map(([k, v]) => `${k}=${v}`)
    .join('&')}`;

/** Some events are pushed twice (once per token side). Remember recent ids. */
export class RecentSet {
  private readonly seen = new Set<string>();
  constructor(private readonly limit = 5000) {}
  add(id: string): boolean {
    if (this.seen.has(id)) return false;
    this.seen.add(id);
    if (this.seen.size > this.limit) {
      const oldest = this.seen.values().next().value;
      if (oldest !== undefined) this.seen.delete(oldest);
    }
    return true;
  }
}

/**
 * One CMC WebSocket connection. Emits `data` (DataFrame), `state` (StreamState) and
 * `fatal` (string, plan or auth errors that make reconnecting pointless).
 */
export class CmcStream extends EventEmitter {
  state: StreamState = 'idle';
  /** sub_count from the last ack, which is the server's own view. */
  subCount = 0;
  lastError: string | null = null;

  private socket: SocketLike | null = null;
  private attempt = 0;
  private nextId = 1;
  private pingTimer: NodeJS.Timeout | null = null;
  private retryTimer: NodeJS.Timeout | null = null;
  private lastFrameAt = 0;
  private readonly subs = new Map<string, Subscription>();
  private readonly connectImpl: () => SocketLike;
  private readonly random: () => number;
  private readonly now: () => number;

  constructor(private readonly options: StreamOptions) {
    super();
    this.connectImpl =
      options.connect ??
      (() =>
        new WebSocket(WS_URL, {
          headers: { 'X-CMC_PRO_API_KEY': options.apiKey },
          handshakeTimeout: 15_000,
          followRedirects: false,
        }) as unknown as SocketLike);
    this.random = options.random ?? Math.random;
    this.now = options.now ?? Date.now;
  }

  get size(): number {
    return this.subs.size;
  }

  subscribe(sub: Subscription): boolean {
    const key = subKey(sub);
    if (this.subs.has(key)) return true;
    if (this.subs.size >= MAX_SUBS_PER_CONNECTION) return false;
    this.subs.set(key, sub);
    if (this.state === 'open') this.socket?.send(subscribeFrame(this.nextId++, sub));
    return true;
  }

  unsubscribe(sub: Subscription): void {
    if (!this.subs.delete(subKey(sub)) || this.state !== 'open') return;
    const frame = JSON.parse(subscribeFrame(this.nextId++, sub)) as Record<string, unknown>;
    this.socket?.send(JSON.stringify({ ...frame, method: 'unsubscribe' }));
  }

  start(): void {
    if (this.state === 'connecting' || this.state === 'open' || this.state === 'stopped') return;
    if (!this.options.budget.canStream()) {
      this.lastError = 'WebSocket credit cap reached';
      this.setState('waiting');
      this.scheduleRetry(10 * 60_000);
      return;
    }
    this.setState('connecting');
    const socket = this.connectImpl();
    this.socket = socket;
    socket.on('open', () => {
      this.lastFrameAt = this.now();
      this.setState('open');
      for (const sub of this.subs.values()) socket.send(subscribeFrame(this.nextId++, sub));
      this.startPing(20_000);
    });
    socket.on('message', (data) => this.onMessage(String(data)));
    socket.on('error', (error) => {
      this.lastError = redact(error.message, [this.options.apiKey]);
    });
    socket.on('close', () => this.onClose(socket));
  }

  stop(): void {
    this.setState('stopped');
    this.clearTimers();
    this.socket?.close();
    this.socket = null;
  }

  private setState(state: StreamState): void {
    if (this.state === state) return;
    this.state = state;
    this.emit('state', state);
  }

  private clearTimers(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.pingTimer = null;
    this.retryTimer = null;
  }

  private startPing(everyMs: number): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      // Three silent intervals mean a dead link that TCP has not noticed.
      if (this.now() - this.lastFrameAt > everyMs * 3) {
        (this.socket?.terminate ?? this.socket?.close)?.call(this.socket);
        return;
      }
      this.socket?.send(JSON.stringify({ id: this.nextId++, method: 'ping' }));
    }, everyMs);
    this.pingTimer.unref?.();
  }

  private scheduleRetry(delay: number): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.start(), delay);
    this.retryTimer.unref?.();
  }

  private onClose(socket: SocketLike): void {
    if (socket !== this.socket) return;
    this.clearTimers();
    this.socket = null;
    if (this.state === 'stopped') return;
    this.setState('waiting');
    this.scheduleRetry(backoffMs(this.attempt++, this.random));
  }

  private onMessage(text: string): void {
    this.lastFrameAt = this.now();
    // The docs price "per message received", so every frame counts.
    this.options.budget.addWsMessage();
    this.options.onFrame?.(redact(text, [this.options.apiKey]));
    let frame: Record<string, unknown>;
    try {
      frame = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return;
    }
    switch (frame.type) {
      case 'welcome': {
        const interval = Number(frame.ping_interval_ms);
        if (Number.isFinite(interval) && interval >= 1_000) this.startPing(Math.min(interval, 20_000));
        break;
      }
      case 'ack':
        if (Number.isFinite(Number(frame.sub_count))) this.subCount = Number(frame.sub_count);
        break;
      case 'error':
        this.onErrorFrame(frame);
        break;
      case 'data':
        this.onData(frame, text);
        break;
    }
    if (!this.options.budget.canStream() && this.socket) {
      this.lastError = 'WebSocket credit cap reached';
      const socket = this.socket;
      this.clearTimers();
      this.socket = null;
      socket.close();
      this.setState('waiting');
      this.scheduleRetry(10 * 60_000);
    }
  }

  private onErrorFrame(frame: Record<string, unknown>): void {
    const status = (frame.status ?? {}) as Record<string, unknown>;
    const code = String(status.error_code ?? '');
    const message = redact(String(status.error_message ?? 'WebSocket error'), [this.options.apiKey]);
    this.lastError = `${code} ${message}`.trim();
    if (FATAL_CODES.has(code)) {
      this.stop();
      this.emit('fatal', this.lastError);
    }
  }

  private onData(frame: Record<string, unknown>, text: string): void {
    const data = frame.data;
    if (typeof frame.channel !== 'string' || typeof data !== 'object' || data === null) return;
    this.attempt = 0;
    const params = (frame.params ?? {}) as Record<string, unknown>;
    const ts = Number(frame.ts) || this.now();
    const receipt = this.options.receipts.add({
      id: this.options.receipts.nextId(),
      endpoint: frame.channel,
      method: 'WS',
      params,
      mode: 'ws',
      httpStatus: 101,
      cmcStatus: null,
      fetchedAt: new Date(this.now()).toISOString(),
      latencyMs: Math.max(0, this.now() - ts),
      cache: 'live',
      sha256: sha256(text),
      excerpt: redact(text, [this.options.apiKey]).slice(0, EXCERPT_LIMIT),
    });
    const push: DataFrame = { channel: frame.channel, params, data: data as Record<string, unknown>, ts, receipt };
    this.emit('data', push);
  }
}
