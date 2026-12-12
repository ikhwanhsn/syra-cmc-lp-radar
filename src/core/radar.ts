import type { CmcClient } from '../cmc/client.js';
import { CONTEXT_ONLY, getKeyInfo } from '../cmc/endpoints.js';
import { mapLimit } from '../cmc/limiter.js';
import type { Receipt } from '../cmc/receipts.js';
import type { Candle } from '../cmc/schemas.js';
import { getChain, type Config } from '../config.js';
import { enrichPool, fetchTags, fetchTokenData, PoolCandleProbe, type TagBoard, type TokenData } from './enrich.js';
import { getRegime } from './regime.js';
import { findRepeatLps } from './repeatLps.js';
import { classify, RULES } from './rules.js';
import { scorePool } from './score.js';
import { eligible, fetchPool, fetchUniverse } from './universe.js';
import type { LpEvent, RadarRow, Regime, RepeatLp, UniversePool, UniverseStats } from './types.js';

export interface Scan {
  chain: string;
  dex: string;
  startedAt: string;
  finishedAt: string;
  rows: RadarRow[];
  /** Pools that passed the filters but were not enriched on this plan. */
  notEnriched: number;
  stats: UniverseStats;
  repeatLps: RepeatLp[];
  events: LpEvent[];
  receiptIds: string[];
  errors: string[];
  /** Known plan limits on context-only lists (for example meme: HTTP 403). They never change a class. */
  notes: string[];
  credits: { calls: number; reported: number };
}

export interface ScanProgress {
  running: boolean;
  step: string;
  done: number;
  total: number;
  error: string | null;
}

export interface PoolReport {
  row: RadarRow;
  candles: Candle[];
  events: LpEvent[];
  receipts: Receipt[];
}

const ORDER: Record<RadarRow['verdict']['classification'], number> = {
  COOLED_RUNNER: 0,
  WATCH: 1,
  TOO_THIN: 2,
  FRENZY: 3,
  RISK_BLOCK: 4,
  DATA_SUSPECT: 5,
};

export function sortRows(rows: RadarRow[]): RadarRow[] {
  return rows.sort(
    (a, b) =>
      ORDER[a.verdict.classification] - ORDER[b.verdict.classification] ||
      (b.score?.total ?? -1) - (a.score?.total ?? -1) ||
      (b.pool.volume24h.value ?? 0) - (a.pool.volume24h.value ?? 0),
  );
}

/**
 * Taking the top pools by turnover alone spends a small shortlist on frenzied pools. So three
 * quarters of it goes to pools inside the cooled-runner turnover band, the ones that moved most in
 * 24h first and one pool per token before second pools. The rest goes to the highest turnover.
 */
export function pickShortlist(pools: UniversePool[], size: number): UniversePool[] {
  if (pools.length <= size) return pools;
  const { minTurnover, maxTurnover } = RULES.cooled;
  const inBand = pools
    .filter((pool) => (pool.turnover.value ?? 0) >= minTurnover && (pool.turnover.value ?? 0) <= maxTurnover)
    .sort((a, b) => Math.abs(b.change24h.value ?? 0) - Math.abs(a.change24h.value ?? 0));
  const seen = new Set<string>();
  const first: UniversePool[] = [];
  const second: UniversePool[] = [];
  for (const pool of inBand) {
    (seen.has(pool.target.address) ? second : first).push(pool);
    seen.add(pool.target.address);
  }
  const picked = new Set([...first, ...second].slice(0, Math.ceil(size * 0.75)));
  for (const pool of pools) {
    if (picked.size >= size) break;
    picked.add(pool);
  }
  return [...picked];
}

const TOKEN_TTL_MS = 30 * 60_000;
const REPORT_CACHE = 80;
/** Regime is served from memory and refreshed behind the reader; past the second age the reader waits. */
const REGIME_FRESH_MS = 5 * 60_000;
const REGIME_STALE_MS = 60 * 60_000;

export class Radar {
  readonly progress: ScanProgress = { running: false, step: 'idle', done: 0, total: 0, error: null };
  private scans = new Map<string, Scan>();
  private running = new Map<string, Promise<Scan>>();
  private tokens = new Map<string, { at: number; data: TokenData }>();
  private tags = new Map<string, TagBoard>();
  private regimes = new Map<string, { at: number; value: Regime }>();
  private regimeJobs = new Map<string, Promise<Regime>>();
  private tokenJobs = new Map<string, Promise<TokenData>>();
  private readonly probe = new PoolCandleProbe();
  private rateLimitApplied = false;
  /** Called after each finished scan. The server logs memory here; stdout belongs to MCP in stdio mode. */
  onScan: ((scan: Scan) => void) | undefined;

  constructor(
    readonly cmc: CmcClient,
    readonly config: Config,
  ) {}

  latest(chain: string, dex: string): Scan | null {
    return this.scans.get(`${chain}:${dex}`) ?? null;
  }

  /** One log line to check that memory stays flat between scans. */
  memoryLine(): string {
    const { heapUsed, rss } = process.memoryUsage();
    const mb = (bytes: number) => Math.round(bytes / 1024 / 1024);
    return `Scan memory: heapUsed=${mb(heapUsed)}MB rss=${mb(rss)}MB cache=${this.cmc.cacheSize} tokens=${this.tokens.size} receipts=${this.cmc.receipts.restSize}`;
  }

  /** One scan at a time per DEX; concurrent callers share it. */
  scan(chainId = 'solana', dexSlug?: string): Promise<Scan> {
    const dex = dexSlug ?? getChain(chainId).defaultDex;
    const id = `${chainId}:${dex}`;
    const current = this.running.get(id);
    if (current) return current;
    const job = this.runScan(chainId, dex).finally(() => this.running.delete(id));
    this.running.set(id, job);
    return job;
  }

  private async applyRateLimit(): Promise<void> {
    if (this.rateLimitApplied || !this.cmc.keyed || this.cmc.recorded) return;
    this.rateLimitApplied = true;
    try {
      const { data } = await getKeyInfo(this.cmc);
      // Basic allows far fewer calls per minute than Startup, so read it instead of assuming.
      this.cmc.setRateLimit(data.data.plan.rate_limit_minute ?? 30);
    } catch {
      this.cmc.setRateLimit(30);
    }
  }

  private async runScan(chainId: string, dex: string): Promise<Scan> {
    const chain = getChain(chainId);
    const startedAt = new Date(this.cmc.clock()).toISOString();
    const before = this.cmc.budget.usage();
    const p = this.progress;
    Object.assign(p, { running: true, step: 'Loading the pool universe', done: 0, total: 0, error: null });
    try {
      await this.applyRateLimit();
      // With a key these run beside the universe. Keyless calls go one by one, so there the pools come first.
      const early = this.cmc.keyed;
      if (early) void this.refreshRegime(chainId).catch(() => undefined);
      const tagJob = early ? fetchTags(this.cmc, chain) : null;
      const universe = await fetchUniverse(this.cmc, chain, {
        dex,
        count: this.config.universe,
        liquidityMin: this.config.liquidityMin,
        volumeMin: this.config.volumeMin,
      });
      const limits = { liquidityMin: this.config.liquidityMin, volumeMin: this.config.volumeMin };
      const all = eligible(universe.pools, limits);
      const shortlist = this.pickShortlist(all);
      const tokens = [...new Set(shortlist.map((pool) => pool.target.address))];
      Object.assign(p, { step: 'Reading token and LP data', total: tokens.length });

      const tags = await (tagJob ?? fetchTags(this.cmc, chain));
      this.tags.set(chainId, tags);
      const tokenData = new Map<string, TokenData>();
      await mapLimit(tokens, this.cmc.keyed ? 20 : 5, async (token) => {
        tokenData.set(token, await this.tokenData(chainId, dex, token));
        p.done += 1;
      });

      p.step = 'Scoring';
      const events = [...tokenData.values()].flatMap((data) => data.events);
      const symbols = new Map(shortlist.map((pool) => [pool.target.address, pool.target.symbol]));
      const now = this.cmc.clock();
      const repeatLps = findRepeatLps(events, symbols, now);
      const wallets = new Set(repeatLps.map((lp) => lp.wallet));
      const rows = await mapLimit(shortlist, this.cmc.keyed ? 20 : 5, (pool) =>
        this.buildRow(pool, tokenData.get(pool.target.address) as TokenData, tags, wallets),
      );
      for (const pool of universe.pools) {
        if (pool.suspect) rows.push({ pool, enrichment: null, verdict: classify(pool, null), score: null });
      }

      const after = this.cmc.budget.usage();
      const scan: Scan = {
        chain: chainId,
        dex,
        startedAt,
        finishedAt: new Date(this.cmc.clock()).toISOString(),
        rows: sortRows(rows),
        notEnriched: all.length - shortlist.length,
        stats: universe.stats,
        repeatLps,
        events: events.sort((a, b) => b.ts - a.ts).slice(0, 1000),
        receiptIds: [...universe.receiptIds, ...tags.receiptIds],
        errors: [
          ...universe.errors,
          ...tags.errors
            .filter((error) => !CONTEXT_ONLY.has(error.step))
            .map((error) => `${error.step}: ${error.message}`),
        ],
        notes: tags.errors
          .filter((error) => CONTEXT_ONLY.has(error.step))
          .map(
            (error) => `${error.step}: ${error.message} (known plan limit; context tag only, never changes a class)`,
          ),
        credits: {
          calls: after.restCalls + after.keylessCalls - before.restCalls - before.keylessCalls,
          reported: after.rest + after.keylessReported - before.rest - before.keylessReported,
        },
      };
      this.scans.set(`${chainId}:${dex}`, scan);
      Object.assign(p, { running: false, step: 'idle' });
      this.onScan?.(scan);
      return scan;
    } catch (error) {
      Object.assign(p, { running: false, step: 'failed', error: (error as Error).message });
      throw error;
    }
  }

  private pickShortlist(pools: UniversePool[]): UniversePool[] {
    // Without a key CMC allows about one call per 2 s, so fewer pools get the in-depth checks.
    const size =
      this.cmc.keyed || this.cmc.recorded
        ? this.config.shortlist
        : Math.min(this.config.shortlist, this.config.keylessShortlist);
    return pickShortlist(pools, size);
  }

  private async tokenData(chainId: string, dex: string, token: string): Promise<TokenData> {
    const key = `${chainId}:${dex}:${token}`;
    const known = this.tokens.get(key);
    if (known && this.cmc.clock() - known.at < TOKEN_TTL_MS) return known.data;
    const current = this.tokenJobs.get(key);
    if (current) return current;
    const job = this.loadToken(chainId, dex, token, key).finally(() => this.tokenJobs.delete(key));
    this.tokenJobs.set(key, job);
    return job;
  }

  /** For pages: the last known data at once, with a refresh behind it when that is old. */
  private async tokenDataFast(chainId: string, dex: string, token: string): Promise<TokenData> {
    const known = this.tokens.get(`${chainId}:${dex}:${token}`);
    const fresh = this.tokenData(chainId, dex, token);
    if (!known) return fresh;
    fresh.catch(() => undefined);
    return known.data;
  }

  private async loadToken(chainId: string, dex: string, token: string, key: string): Promise<TokenData> {
    const data = await fetchTokenData(this.cmc, getChain(chainId), dex, token);
    const now = this.cmc.clock();
    for (const [id, entry] of this.tokens) if (now - entry.at >= TOKEN_TTL_MS) this.tokens.delete(id);
    this.tokens.delete(key);
    this.tokens.set(key, { at: now, data });
    if (this.tokens.size > REPORT_CACHE) {
      const oldest = this.tokens.keys().next().value;
      if (oldest !== undefined) this.tokens.delete(oldest);
    }
    return data;
  }

  private async buildRow(
    pool: UniversePool,
    token: TokenData,
    tags: TagBoard,
    wallets: ReadonlySet<string>,
  ): Promise<RadarRow> {
    const candles = this.probe.worthTrying(this.cmc)
      ? await this.probe.fetch(this.cmc, getChain(pool.chain), pool.address)
      : null;
    const enrichment = enrichPool(pool, token, tags, wallets, this.cmc.clock(), candles);
    const verdict = classify(pool, enrichment);
    const ranked = verdict.classification === 'COOLED_RUNNER' || verdict.classification === 'WATCH';
    return { pool, enrichment, verdict, score: ranked ? scorePool(pool, enrichment) : null };
  }

  async pool(address: string, chainId = 'solana'): Promise<PoolReport | null> {
    const chain = getChain(chainId);
    const scans = [...this.scans.values()].filter((scan) => scan.chain === chainId);
    const known = scans.flatMap((scan) => scan.rows).find((row) => row.pool.address === address);
    const pool = known?.pool ?? (await fetchPool(this.cmc, chain, address));
    if (!pool) return null;
    const token = await this.tokenDataFast(chainId, pool.dex || chain.defaultDex, pool.target.address);
    const tags = this.tags.get(chainId) ?? { tags: new Map(), receiptIds: [], errors: [] };
    const wallets = new Set(scans.flatMap((scan) => scan.repeatLps.map((lp) => lp.wallet)));
    const row = known?.enrichment ? known : await this.buildRow(pool, token, tags, wallets);
    const ids = new Set([...collectReceiptIds(row), ...token.eventReceiptIds]);
    return {
      row,
      candles: token.tokenCandles ?? [],
      events: token.events,
      receipts: this.cmc.receipts.pick(ids),
    };
  }

  regime(chainId = 'solana'): Promise<Regime> {
    const known = this.regimes.get(chainId);
    const age = known ? this.cmc.clock() - known.at : Infinity;
    if (known && age < REGIME_FRESH_MS) return Promise.resolve(known.value);
    const job = this.refreshRegime(chainId);
    if (!known || age >= REGIME_STALE_MS) return job;
    job.catch(() => undefined);
    return Promise.resolve(known.value);
  }

  private refreshRegime(chainId: string): Promise<Regime> {
    const current = this.regimeJobs.get(chainId);
    if (current) return current;
    const job = getRegime(this.cmc, getChain(chainId))
      .then((value) => {
        // A failed refresh must not replace good inputs with none.
        if (value.inputs.length > 0) this.regimes.set(chainId, { at: this.cmc.clock(), value });
        return value;
      })
      .finally(() => this.regimeJobs.delete(chainId));
    this.regimeJobs.set(chainId, job);
    return job;
  }
}

/** Every receipt id reachable from a value, for the receipts[] block of a response. */
export function collectReceiptIds(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectReceiptIds(item, into);
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if ((key === 'receiptIds' || key === 'tagReceiptIds') && Array.isArray(item)) {
        for (const id of item) if (typeof id === 'string') into.add(id);
      } else if (key === 'receiptId' && typeof item === 'string') into.add(item);
      else collectReceiptIds(item, into);
    }
  }
  return into;
}
