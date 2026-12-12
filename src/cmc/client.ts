import type { z } from 'zod';
import { Budget } from './budget.js';
import { KEYED_BASE, KEYLESS_BASE, classifyFailure, shouldDropKey, type FailureKind } from './keyless.js';
import { Limiter, sleep } from './limiter.js';
import { ReceiptStore, excerptOf, redact, sha256, type CmcStatus, type Receipt } from './receipts.js';
import { recordingKey, type Transport, type UpstreamRequest } from './transport.js';

export interface EndpointDef {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  /** Available on /public-api without a key. */
  keyless: boolean;
  plan: 'Basic + keyless' | 'Startup' | 'Basic';
  purpose: string;
}

export interface CallOptions<S extends z.ZodType> {
  params?: Record<string, string | number | undefined>;
  body?: unknown;
  schema: S;
  ttlSec?: number;
  /** Essential calls skip the queue and get a small grace above the daily credit cap. */
  essential?: boolean;
}

export interface CmcResult<T> {
  data: T;
  receipt: Receipt;
}

export class CmcError extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly endpoint: string,
    message: string,
    readonly receipt?: Receipt,
  ) {
    super(message);
    this.name = 'CmcError';
  }
}

export interface RawCapture {
  request: UpstreamRequest;
  key: string;
  httpStatus: number;
  text: string;
  receipt: Receipt;
}

export interface ClientOptions {
  transport: Transport;
  apiKey?: string | undefined;
  budget: Budget;
  receipts?: ReceiptStore;
  limiter?: Limiter;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  onRaw?: (capture: RawCapture) => void;
}

interface CacheEntry {
  expires: number;
  storedAt: number;
  data: unknown;
  receipt: Receipt;
}

const RATE_DELAYS_MS = [5_000, 10_000, 15_000, 20_000, 30_000, 30_000];
const SERVER_DELAYS_MS = [1_500, 4_000];
const PLAN_BLOCK_MS = 60 * 60_000;
export const CACHE_LIMIT = 400;

/** Time until the next UTC minute, plus a second for clock drift. */
export const msToNextMinute = (now: number): number => 60_000 - (now % 60_000) + 1_000;

export function parseStatus(json: unknown): CmcStatus | null {
  if (typeof json !== 'object' || json === null || !('status' in json)) return null;
  const raw = (json as { status: unknown }).status;
  if (typeof raw !== 'object' || raw === null) return null;
  const status = raw as Record<string, unknown>;
  return {
    timestamp: typeof status.timestamp === 'string' ? status.timestamp : null,
    // CMC returns "0" on DEX endpoints and 0 on others.
    error_code: String(status.error_code ?? '0'),
    error_message: typeof status.error_message === 'string' ? status.error_message : null,
    elapsed: Number.isFinite(Number(status.elapsed)) ? Number(status.elapsed) : null,
    credit_count: Number.isFinite(Number(status.credit_count)) ? Number(status.credit_count) : 0,
  };
}

/** Thin fetch wrapper. Every call, good or bad, leaves a receipt. */
export class CmcClient {
  readonly receipts: ReceiptStore;
  readonly budget: Budget;
  /** Set when a key was configured but stopped working. */
  degraded: { reason: string; at: string } | null = null;
  /** Set when the key lost Startup access (the hackathon key reverts to Basic at close), so it was put aside on purpose. */
  retired: { reason: string; at: string } | null = null;
  /** Called once when the key is retired or stops working, so the live layer can switch to polling. */
  onRetire: ((reason: string) => void) | undefined;

  private apiKey: string | undefined;
  private readonly recordedKeyed: boolean;
  private readonly configuredKey: string | undefined;
  private readonly transport: Transport;
  private readonly limiter: Limiter;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inflight = new Map<string, Promise<CmcResult<unknown>>>();
  private readonly planBlocked = new Map<string, { until: number; message: string }>();
  /** Startup endpoints that answered with this key. A plan error from one of them later means a downgrade. */
  private readonly startupWorked = new Set<string>();
  onRaw: ((capture: RawCapture) => void) | undefined;

  constructor(options: ClientOptions) {
    this.transport = options.transport;
    this.apiKey = options.apiKey;
    this.configuredKey = options.apiKey;
    this.recordedKeyed = options.transport.recordedMode === 'keyed';
    this.budget = options.budget;
    this.receipts = options.receipts ?? new ReceiptStore();
    this.limiter =
      options.limiter ??
      (this.apiKey || this.transport.kind === 'recorded' ? new Limiter(5, 0) : new Limiter(1, 2_200));
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? sleep;
    this.onRaw = options.onRaw;
  }

  get recorded(): boolean {
    return this.transport.kind === 'recorded';
  }

  get keyed(): boolean {
    // A replayed keyed session must build the same requests as the original run.
    return this.apiKey !== undefined || this.recordedKeyed;
  }

  clock(): number {
    return this.now();
  }

  /**
   * Applies the plan's real per-minute limit, leaving 20% headroom. CMC counts calls per minute, so a scan
   * may use the minute in one burst instead of spreading it out.
   */
  setRateLimit(perMinute: number): void {
    if (perMinute <= 0) return;
    const concurrency = Math.min(20, Math.max(5, Math.floor(perMinute / 30)));
    this.limiter.configure(concurrency, 0, Math.max(1, Math.floor(perMinute * 0.8)));
  }

  /** Startup-only features check this before they try. */
  available(def: EndpointDef): { ok: boolean; reason?: string } {
    if (this.recorded) return { ok: true };
    const block = this.planBlocked.get(def.id);
    if (block && block.until > this.now()) return { ok: false, reason: block.message };
    if (!this.keyed && !def.keyless) return { ok: false, reason: 'needs Startup key' };
    return { ok: true };
  }

  /**
   * Stops using the key on purpose: REST moves to CMC's keyless root, which bills no credits, so a key
   * that fell back to Basic does not burn its small monthly quota. Startup-only features turn off.
   */
  retireKey(reason: string): void {
    if (!this.apiKey || this.recorded) return;
    this.retired = { reason, at: new Date(this.now()).toISOString() };
    this.dropKey(reason);
  }

  private dropKey(reason: string): void {
    this.apiKey = undefined;
    this.planBlocked.clear();
    this.cache.clear();
    this.limiter.configure(1, 2_200);
    this.onRetire?.(reason);
  }

  get cacheSize(): number {
    return this.cache.size;
  }

  blockedEndpoints(): { endpoint: string; reason: string }[] {
    return [...this.planBlocked]
      .filter(([, block]) => block.until > this.now())
      .map(([endpoint, block]) => ({ endpoint, reason: block.message }));
  }

  async call<S extends z.ZodType>(def: EndpointDef, options: CallOptions<S>): Promise<CmcResult<z.output<S>>> {
    const params: Record<string, string | number> = {};
    for (const [name, value] of Object.entries(options.params ?? {})) {
      if (value !== undefined) params[name] = value;
    }
    const request: UpstreamRequest = {
      method: def.method,
      path: def.path,
      params,
      ...(options.body === undefined ? {} : { body: options.body }),
    };
    const key = recordingKey(request);

    const hit = this.cache.get(key);
    if (hit && hit.expires > this.now()) {
      const age = Math.max(0, Math.round((this.now() - hit.storedAt) / 1000));
      const receipt: Receipt =
        hit.receipt.cache === 'recorded' ? hit.receipt : { ...hit.receipt, cache: `cached:${age}` };
      return { data: hit.data as z.output<S>, receipt };
    }

    const pending = this.inflight.get(key);
    if (pending) return pending as Promise<CmcResult<z.output<S>>>;

    const availability = this.available(def);
    if (!availability.ok) {
      throw new CmcError('plan', def.path, availability.reason ?? 'not available on this plan');
    }
    if (this.apiKey && !this.budget.canCallRest(options.essential ?? false)) {
      throw new CmcError('budget', def.path, 'Daily CMC credit cap reached');
    }

    const job = this.execute(def, request, key, options);
    this.inflight.set(key, job);
    try {
      return await job;
    } finally {
      this.inflight.delete(key);
    }
  }

  private async execute<S extends z.ZodType>(
    def: EndpointDef,
    request: UpstreamRequest,
    key: string,
    options: CallOptions<S>,
  ): Promise<CmcResult<z.output<S>>> {
    let rateTry = 0;
    let serverTry = 0;
    for (;;) {
      let receipt: Receipt;
      let json: unknown;
      try {
        ({ receipt, json } = await this.limiter.run(() => this.once(request, key), options.essential));
      } catch (error) {
        if (error instanceof CmcError) throw error;
        const delay = SERVER_DELAYS_MS[serverTry++];
        if (delay === undefined) {
          const message = redact(error instanceof Error ? error.message : String(error), [this.configuredKey]);
          throw new CmcError('network', def.path, message);
        }
        await this.sleep(delay);
        continue;
      }

      const errorCode = receipt.cmcStatus?.error_code ?? (receipt.httpStatus < 400 ? '0' : String(receipt.httpStatus));
      if (receipt.httpStatus >= 200 && receipt.httpStatus < 300 && errorCode === '0') {
        const parsed = options.schema.safeParse(json);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          throw new CmcError(
            'schema',
            def.path,
            `Unexpected response shape at ${issue?.path.join('.') || '(root)'}: ${issue?.message ?? 'unknown'}`,
            receipt,
          );
        }
        if (options.ttlSec) this.store(key, options.ttlSec, parsed.data, receipt);
        if (this.apiKey && !def.keyless) this.startupWorked.add(def.id);
        return { data: parsed.data, receipt };
      }

      const kind = classifyFailure(receipt.httpStatus, errorCode);
      const message = receipt.cmcStatus?.error_message || `HTTP ${receipt.httpStatus}`;
      if (kind === 'rate' && rateTry < RATE_DELAYS_MS.length && !this.recorded) {
        const step = RATE_DELAYS_MS[rateTry++] as number;
        // CMC resets a key's limit at the start of each minute, so retrying before that only fails again.
        const delay = this.apiKey && errorCode === '1008' ? msToNextMinute(this.now()) : step;
        this.limiter.pause(delay); // the pool is shared, so hold everyone
        await this.sleep(delay);
        continue;
      }
      if (kind === 'server' && serverTry < SERVER_DELAYS_MS.length && !this.recorded) {
        await this.sleep(SERVER_DELAYS_MS[serverTry++] as number);
        continue;
      }
      // Check the key this request was sent with: parallel calls can fail after the first one dropped it.
      if (receipt.mode === 'keyed' && !this.recorded && shouldDropKey(kind)) {
        if (this.apiKey) {
          this.degraded = { reason: message, at: new Date(this.now()).toISOString() };
          this.dropKey(message);
        }
        if (def.keyless) continue; // retry once on the keyless root
      }
      // 1013 on the keyless root depends on the params (time windows), so only block Startup endpoints.
      if (kind === 'plan' && !def.keyless && !this.recorded) {
        if (this.apiKey && this.startupWorked.has(def.id)) {
          this.retireKey(`${def.path} worked earlier and now returns "${message}", so the key lost Startup access`);
          throw new CmcError(kind, def.path, message, receipt);
        }
        this.planBlocked.set(def.id, { until: this.now() + PLAN_BLOCK_MS, message });
      }
      throw new CmcError(kind, def.path, message, receipt);
    }
  }

  private async once(request: UpstreamRequest, key: string): Promise<{ receipt: Receipt; json: unknown }> {
    const apiKey = this.apiKey;
    const started = Date.now();
    const response = await this.transport.send(request, apiKey ? KEYED_BASE : KEYLESS_BASE, apiKey);
    if (response.status === 0) {
      throw new CmcError('not_recorded', request.path, 'This call is not in the recording');
    }
    let json: unknown = null;
    try {
      json = JSON.parse(response.text);
    } catch {
      // A gateway error page. The HTTP status decides what happens next.
    }
    const status = parseStatus(json);
    const mode = response.mode ?? (apiKey ? 'keyed' : 'keyless');
    if (!this.recorded) this.budget.addRest(status?.credit_count ?? 0, mode === 'keyed');
    const receipt = this.receipts.add({
      id: this.receipts.nextId(),
      endpoint: request.path,
      method: request.method,
      params: JSON.parse(
        redact(JSON.stringify({ ...request.params, ...(request.body === undefined ? {} : { body: request.body }) }), [
          this.configuredKey,
        ]),
      ) as Record<string, unknown>,
      mode,
      httpStatus: response.status,
      cmcStatus: status,
      fetchedAt: response.fetchedAt ?? new Date(this.now()).toISOString(),
      latencyMs: response.latencyMs ?? Date.now() - started,
      cache: this.recorded ? 'recorded' : 'live',
      sha256: response.sha256 ?? sha256(response.text),
      excerpt: excerptOf(redact(response.text, [this.configuredKey])),
    });
    this.onRaw?.({ request, key, httpStatus: response.status, text: response.text, receipt });
    return { receipt, json };
  }

  private store(key: string, ttlSec: number, data: unknown, receipt: Receipt): void {
    const now = this.now();
    for (const [id, entry] of this.cache) if (entry.expires <= now) this.cache.delete(id);
    this.cache.delete(key);
    this.cache.set(key, { data, receipt, storedAt: now, expires: now + ttlSec * 1000 });
    if (this.cache.size > CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
  }
}
