import { createHash } from 'node:crypto';

export type CacheLabel = 'live' | 'recorded' | `cached:${number}`;

export interface CmcStatus {
  timestamp: string | null;
  error_code: string;
  error_message: string | null;
  elapsed: number | null;
  credit_count: number;
}

/** Proof of one upstream call. Derived numbers carry the ids of the receipts behind them. */
export interface Receipt {
  id: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'WS';
  params: Record<string, unknown>;
  mode: 'keyed' | 'keyless' | 'ws' | 'x402' | 'non-cmc';
  httpStatus: number;
  cmcStatus: CmcStatus | null;
  fetchedAt: string;
  latencyMs: number;
  cache: CacheLabel;
  sha256: string;
  excerpt: string;
}

/** A receipt without the bulky proof fields, for pages that fetch the full one when it is opened. */
export type ReceiptRef = Omit<Receipt, 'params' | 'sha256' | 'excerpt'>;

export function toRef(receipt: Receipt): ReceiptRef {
  const { id, endpoint, method, mode, httpStatus, cmcStatus, fetchedAt, latencyMs, cache } = receipt;
  return { id, endpoint, method, mode, httpStatus, cmcStatus, fetchedAt, latencyMs, cache };
}

export const EXCERPT_LIMIT = 600;

/** Copies the start of a body. A plain slice() keeps the whole body in memory for as long as the excerpt lives. */
export function excerptOf(text: string): string {
  return Buffer.from(text.slice(0, EXCERPT_LIMIT)).toString();
}

export function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** Removes a secret from any text before it can reach a receipt, a log line or a file. */
export function redact(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret && secret.length >= 8) out = out.split(secret).join('[REDACTED]');
  }
  return out;
}

/** REST and WebSocket receipts are kept apart so a busy stream cannot evict scan evidence. */
export class ReceiptStore {
  private readonly rest = new Map<string, Receipt>();
  private readonly stream = new Map<string, Receipt>();
  private counter = 0;

  constructor(
    private readonly restLimit = 2000,
    private readonly streamLimit = 500,
  ) {}

  nextId(): string {
    this.counter += 1;
    return `r${this.counter.toString(36).padStart(4, '0')}`;
  }

  add(receipt: Receipt): Receipt {
    const [map, limit] = receipt.mode === 'ws' ? [this.stream, this.streamLimit] : [this.rest, this.restLimit];
    map.set(receipt.id, receipt);
    if (map.size > limit) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
    return receipt;
  }

  get restSize(): number {
    return this.rest.size;
  }

  /** Changes whenever a receipt is added. */
  get version(): number {
    return this.counter;
  }

  get(id: string): Receipt | undefined {
    return this.rest.get(id) ?? this.stream.get(id);
  }

  pick(ids: Iterable<string>): Receipt[] {
    const out: Receipt[] = [];
    for (const id of new Set(ids)) {
      const receipt = this.get(id);
      if (receipt) out.push(receipt);
    }
    return out;
  }

  latest(limit: number): Receipt[] {
    const newest = (a: Receipt, b: Receipt) =>
      a.fetchedAt === b.fetchedAt ? (a.id < b.id ? 1 : -1) : a.fetchedAt < b.fetchedAt ? 1 : -1;
    return [...this.rest.values(), ...this.stream.values()].sort(newest).slice(0, limit);
  }
}
