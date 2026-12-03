import { CmcError, type CmcClient } from '../cmc/client.js';
import {
  ENDPOINTS,
  getCandles,
  getGainers,
  getHolderTrend,
  getHolders,
  getLiquidityChanges,
  getMemes,
  getNewTokens,
  getSecurity,
  getTokenPools,
  getTrending,
} from '../cmc/endpoints.js';
import type { Candle, TokenPool } from '../cmc/schemas.js';
import { sameAddress, type ChainConfig } from '../config.js';
import { changePct, drawdownPct, hourlyVolPct, isStale } from './candles.js';
import { dedupe, dexOf, eventsForQuote, summarizeFlow, toEvents } from './lpFlow.js';
import { derived, direct, missing } from './metric.js';
import { presence } from './repeatLps.js';
import { RULES } from './rules.js';
import type { Enrichment, LpEvent, Metric, SecuritySummary, UniversePool } from './types.js';

const HOUR = 3_600_000;
/** Dust events hide the real flow and burn pages, so ask CMC for events of at least this size. */
export const MIN_EVENT_USD = 100;
const LIQUIDITY_PAGE = 100;

export interface TokenData {
  pools: TokenPool[] | null;
  poolsReceiptId: string | null;
  tokenCandles: Candle[] | null;
  tokenCandlesReceiptId: string | null;
  events: LpEvent[];
  eventReceiptIds: string[];
  eventsFetched: boolean;
  oldestFetched: number | null;
  security: SecuritySummary;
  holders: Metric;
  holderTrend: Metric;
  errors: { step: string; message: string }[];
}

export interface TagBoard {
  tags: Map<string, Set<string>>;
  receiptIds: string[];
  errors: { step: string; message: string }[];
}

export function summarizeSecurity(
  data: Awaited<ReturnType<typeof getSecurity>>['data']['data'],
  receiptId: string,
): SecuritySummary {
  const row = data[0];
  if (!row || !row.securityLevel) {
    return { level: null, safeLike: null, highRisk: [], otherHits: [], receiptIds: [receiptId] };
  }
  const high = new Set<string>(RULES.risk.highRiskLevels);
  const hits = row.securityItems.filter((item) => item.isHit);
  const name = (item: (typeof hits)[number]) => item.code || item.riskCode;
  return {
    level: row.securityLevel,
    safeLike: (RULES.risk.safeLevels as readonly string[]).includes(row.securityLevel.toLowerCase()),
    highRisk: hits.filter((item) => high.has(item.riskyLevel.toLowerCase())).map(name),
    otherHits: hits.filter((item) => !high.has(item.riskyLevel.toLowerCase())).map(name),
    receiptIds: [receiptId],
  };
}

/** Everything that is per token, so sibling pools share the calls. */
export async function fetchTokenData(
  cmc: CmcClient,
  chain: ChainConfig,
  dexSlug: string,
  token: string,
): Promise<TokenData> {
  const out: TokenData = {
    pools: null,
    poolsReceiptId: null,
    tokenCandles: null,
    tokenCandlesReceiptId: null,
    events: [],
    eventReceiptIds: [],
    eventsFetched: false,
    oldestFetched: null,
    security: { level: null, safeLike: null, highRisk: [], otherHits: [], receiptIds: [] },
    holders: missing('count', 'not fetched'),
    holderTrend: missing('pct', 'not fetched'),
    errors: [],
  };
  const step = async (name: string, job: () => Promise<void>) => {
    try {
      await job();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      out.errors.push({ step: name, message: error instanceof CmcError ? `${error.kind}: ${message}` : message });
    }
  };

  await Promise.all([
    step('token/pools', async () => {
      const { data, receipt } = await getTokenPools(cmc, chain, token);
      out.pools = data.data;
      out.poolsReceiptId = receipt.id;
    }),
    step('k-line/candles', async () => {
      // Keyless rejects windows (1013) but returns the latest candles for a token address.
      const now = cmc.clock();
      const window = cmc.keyed ? { from: now - 14 * 24 * HOUR, to: now } : {};
      const { data, receipt } = await getCandles(cmc, chain, {
        address: token,
        interval: '1h',
        limit: 336,
        ...window,
      });
      if (isStale(data.data, now)) throw new Error('candle series is empty or stale');
      out.tokenCandles = data.data;
      out.tokenCandlesReceiptId = receipt.id;
    }),
    step('liquidity-change', async () => {
      const now = cmc.clock();
      const dex = dexOf(chain, dexSlug);
      const maxPages = cmc.keyed ? 5 : 2;
      const since = now - RULES.repeatLp.windowHours * HOUR;
      let lastId: string | undefined;
      let reachedEnd = false;
      for (let page = 0; page < maxPages; page++) {
        const { data, receipt } = await getLiquidityChanges(cmc, chain, {
          token,
          limit: LIQUIDITY_PAGE,
          minVolume: MIN_EVENT_USD,
          lastId,
          ...(cmc.keyed ? { startTime: since, endTime: now } : {}),
        });
        out.eventReceiptIds.push(receipt.id);
        out.eventsFetched = true;
        const rows = data.data.lcs;
        out.events.push(...toEvents(rows, token, dex, receipt.id));
        const oldest = rows.at(-1)?.ts ?? null;
        if (oldest !== null) out.oldestFetched = oldest;
        lastId = data.data.lastId || undefined;
        if (rows.length < LIQUIDITY_PAGE || !lastId) {
          reachedEnd = true;
          break;
        }
        if (oldest !== null && oldest < since) break;
      }
      if (reachedEnd) out.oldestFetched = null;
      out.events = dedupe(out.events);
    }),
    step('security', async () => {
      const { data, receipt } = await getSecurity(cmc, chain, token);
      out.security = summarizeSecurity(data.data, receipt.id);
    }),
    step('holders/count', async () => {
      const { data, receipt } = await getHolders(cmc, chain, token);
      out.holders = direct(data.data.count, 'count', receipt);
    }),
    step('holders/trend', async () => {
      const availability = cmc.available(ENDPOINTS.holderTrend);
      if (!availability.ok) {
        out.holderTrend = missing('pct', availability.reason ?? 'needs Startup key');
        return;
      }
      const { data, receipt } = await getHolderTrend(cmc, chain, token);
      const points = data.data
        .filter((point) => point.ts !== null && point.holders !== null)
        .sort((a, b) => (a.ts as number) - (b.ts as number));
      const first = points[0]?.holders ?? null;
      const last = points.at(-1)?.holders ?? null;
      out.holderTrend = derived(
        first && last && points.length > 1 ? (last / first - 1) * 100 : null,
        'pct',
        [receipt.id],
        'change in holders over the last 7 daily points',
      );
    }),
  ]);
  return out;
}

/** Startup discovery boards. On Basic or keyless this returns no tags and says why. */
export async function fetchTags(cmc: CmcClient, chain: ChainConfig): Promise<TagBoard> {
  const board: TagBoard = { tags: new Map(), receiptIds: [], errors: [] };
  const put = (tag: string, rows: { addr: string }[], receiptId: string) => {
    board.receiptIds.push(receiptId);
    for (const row of rows) {
      if (!row.addr) continue;
      const set = board.tags.get(row.addr) ?? new Set<string>();
      set.add(tag);
      board.tags.set(row.addr, set);
    }
  };
  const run = async (tag: string, job: () => Promise<void>) => {
    try {
      await job();
    } catch (error) {
      board.errors.push({ step: tag, message: (error as Error).message });
    }
  };
  await Promise.all([
    run('trending', async () => {
      const { data, receipt } = await getTrending(cmc, chain);
      put('trending', data.data.leaderboardList, receipt.id);
    }),
    run('new', async () => {
      const { data, receipt } = await getNewTokens(cmc, chain);
      put('new', data.data.leaderboardList, receipt.id);
    }),
    run('gainer', async () => {
      const { data, receipt } = await getGainers(cmc, chain);
      put('gainer', data.data.leaderboardList, receipt.id);
    }),
    run('meme', async () => {
      const { data, receipt } = await getMemes(cmc);
      const lists = data.data;
      put('meme', [...lists.newCreations, ...lists.aboutGraduates, ...lists.graduates], receipt.id);
    }),
  ]);
  return board;
}

/** DLMM pool candles come back empty on some plans. Stop asking after three empty answers. */
export class PoolCandleProbe {
  private empty = 0;
  private hits = 0;

  worthTrying(cmc: CmcClient): boolean {
    return cmc.keyed && (this.hits > 0 || this.empty < 3);
  }

  async fetch(cmc: CmcClient, chain: ChainConfig, pool: string) {
    try {
      const now = cmc.clock();
      const { data, receipt } = await getCandles(cmc, chain, {
        address: pool,
        interval: '1h',
        limit: 336,
        from: now - 14 * 24 * HOUR,
        to: now,
      });
      if (isStale(data.data, now)) {
        this.empty += 1;
        return null;
      }
      this.hits += 1;
      return { candles: data.data, receiptId: receipt.id };
    } catch {
      this.empty += 1;
      return null;
    }
  }
}

export function enrichPool(
  pool: UniversePool,
  token: TokenData,
  tags: TagBoard,
  repeat: ReadonlySet<string>,
  now: number,
  poolCandles: { candles: Candle[]; receiptId: string } | null = null,
): Enrichment {
  const poolRow = token.pools?.find((row) => sameAddress(row.addr, pool.address));
  const poolsReceipt = token.poolsReceiptId ? [token.poolsReceiptId] : [];
  const ageHours = poolRow?.pubAt
    ? derived((now - poolRow.pubAt) / HOUR, 'hours', poolsReceipt)
    : missing('hours', token.pools ? 'CMC has no pubAt for this pool' : 'token/pools failed');

  const candles = poolCandles?.candles ?? token.tokenCandles;
  const candleIds = poolCandles
    ? [poolCandles.receiptId]
    : token.tokenCandlesReceiptId
      ? [token.tokenCandlesReceiptId]
      : [];
  const source = poolCandles ? 'pool' : token.tokenCandles ? 'token' : null;
  const candleNote =
    source === 'token' ? 'from token candles, not this pool' : source === 'pool' ? 'from pool candles' : 'no candles';
  const last48 = candles?.filter((candle) => candle.ts >= now - 48 * HOUR) ?? [];
  const last14d = candles?.filter((candle) => candle.ts >= now - 14 * 24 * HOUR) ?? [];

  // Events carry no pool address, so liquidity is compared with all pools of this token, quote and DEX.
  const dexRow = poolRow?.exid;
  const siblings =
    token.pools?.filter(
      (row) =>
        dexRow !== undefined &&
        row.exid === dexRow &&
        (sameAddress(row.t0.addr, pool.quote.address) || sameAddress(row.t1.addr, pool.quote.address)) &&
        (row.liqUsd ?? 0) > 0,
    ) ?? [];
  const siblingLiquidity = siblings.reduce((sum, row) => sum + (row.liqUsd ?? 0), 0);
  const groupEvents = eventsForQuote(token.events, pool.quote.address);

  return {
    ageHours,
    hourlyVol: derived(hourlyVolPct(last48), 'pct', candleIds, candleNote),
    drawdown: derived(drawdownPct(last14d), 'pct', candleIds, candleNote),
    change24h: derived(candles ? changePct(candles, 24) : null, 'pct', candleIds, candleNote),
    holders: token.holders,
    holderTrend: token.holderTrend,
    flow: token.eventsFetched
      ? summarizeFlow(groupEvents, {
          now,
          oldestFetched: token.oldestFetched,
          groupLiquidityUsd: siblingLiquidity || pool.liquidity.value,
          sharedPools: Math.max(1, siblings.length),
          receiptIds: [...token.eventReceiptIds, ...poolsReceipt],
        })
      : null,
    repeat: token.eventsFetched ? presence(groupEvents, repeat, now) : null,
    security: token.security,
    tags: [...(tags.tags.get(pool.target.address) ?? [])],
    tagReceiptIds: tags.receiptIds,
    candleSource: source,
    errors: token.errors,
  };
}
