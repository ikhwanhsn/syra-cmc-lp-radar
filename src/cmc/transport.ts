import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface UpstreamRequest {
  method: 'GET' | 'POST';
  path: string;
  params: Record<string, string | number>;
  body?: unknown;
}

export interface UpstreamResponse {
  status: number;
  text: string;
  /** Set by recorded transports: when the response was really fetched. */
  fetchedAt?: string;
  latencyMs?: number;
  sha256?: string;
  mode?: 'keyed' | 'keyless';
}

export interface Transport {
  readonly kind: 'live' | 'recorded';
  readonly recordedMode?: 'keyed' | 'keyless';
  send(request: UpstreamRequest, base: string, key: string | undefined): Promise<UpstreamResponse>;
}

/** Time-window params change on every run, so they are not part of a recording's identity. */
const VOLATILE = new Set(['from', 'to', 'startTime', 'endTime', 'time_start', 'time_end']);

export function recordingKey(request: UpstreamRequest): string {
  const params = Object.entries(request.params)
    .filter(([name]) => !VOLATILE.has(name))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${value}`)
    .join('&');
  const body = request.body === undefined ? '' : ` ${JSON.stringify(request.body)}`;
  return `${request.method} ${request.path}?${params}${body}`;
}

export function buildUrl(base: string, request: UpstreamRequest): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(request.params)) query.set(name, String(value));
  const suffix = query.toString();
  return `${base}${request.path}${suffix ? `?${suffix}` : ''}`;
}

export class LiveTransport implements Transport {
  readonly kind = 'live';

  constructor(
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 20_000,
  ) {}

  async send(request: UpstreamRequest, base: string, key: string | undefined): Promise<UpstreamResponse> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (key) headers['X-CMC_PRO_API_KEY'] = key;
    if (request.body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await this.fetchImpl(buildUrl(base, request), {
      method: request.method,
      headers,
      ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
      signal: AbortSignal.timeout(this.timeoutMs),
      redirect: 'error', // never forward the key to another host
    });
    return { status: response.status, text: await response.text() };
  }
}

export interface RecordingEntry {
  key: string;
  file: string;
  httpStatus: number;
  fetchedAt: string;
  latencyMs: number;
  sha256: string;
  mode: 'keyed' | 'keyless';
}

export interface RecordingManifest {
  recordedAt: string;
  mode: 'keyed' | 'keyless';
  shortlist: number;
  entries: RecordingEntry[];
}

/** Replays responses captured by scripts/capture-evidence.ts. It never touches the network. */
export class RecordedTransport implements Transport {
  readonly kind = 'recorded';
  readonly manifest: RecordingManifest;
  readonly recordedMode: 'keyed' | 'keyless';
  private readonly byKey: Map<string, RecordingEntry>;

  constructor(private readonly dir: string) {
    const file = join(dir, 'manifest.json');
    if (!existsSync(file)) {
      throw new Error(`No recording in ${dir}. Run "pnpm evidence" then "pnpm seed:demo".`);
    }
    this.manifest = JSON.parse(readFileSync(file, 'utf8')) as RecordingManifest;
    this.recordedMode = this.manifest.mode;
    this.byKey = new Map(this.manifest.entries.map((entry) => [entry.key, entry]));
  }

  async send(request: UpstreamRequest): Promise<UpstreamResponse> {
    const entry = this.byKey.get(recordingKey(request));
    if (!entry) return { status: 0, text: '' };
    const saved = JSON.parse(readFileSync(join(this.dir, entry.file), 'utf8')) as {
      response: unknown;
    };
    return {
      status: entry.httpStatus,
      text: JSON.stringify(saved.response),
      fetchedAt: entry.fetchedAt,
      latencyMs: entry.latencyMs,
      sha256: entry.sha256,
      mode: entry.mode,
    };
  }
}
