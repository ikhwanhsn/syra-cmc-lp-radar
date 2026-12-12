import type { ChainConfig } from '../config.js';
import type { CmcClient, EndpointDef } from './client.js';
import * as s from './schemas.js';

const def = (
  id: string,
  method: 'GET' | 'POST',
  path: string,
  plan: EndpointDef['plan'],
  purpose: string,
): EndpointDef => ({ id, method, path, plan, keyless: plan === 'Basic + keyless', purpose });

/** Every CMC REST endpoint this project calls. Parameter names differ per endpoint. */
/** Endpoints that only add a context tag. A plan refusal there is a known limit, not a fault. */
export const CONTEXT_ONLY = new Set(['meme']);

export const ENDPOINTS = {
  platforms: def('platforms', 'GET', '/v1/dex/platform/list', 'Basic + keyless', 'Platform ids (evidence run only)'),
  spotPairs: def('spotPairs', 'GET', '/v4/dex/spot-pairs/latest', 'Basic + keyless', 'Pool universe'),
  pairQuote: def('pairQuote', 'GET', '/v4/dex/pairs/quotes/latest', 'Basic + keyless', 'Refresh one pool'),
  tokenPools: def('tokenPools', 'GET', '/v1/dex/token/pools', 'Basic + keyless', 'Pool age, sibling pools'),
  candles: def('candles', 'GET', '/v1/k-line/candles', 'Basic + keyless', 'Hourly volatility, drawdown, replay'),
  liquidityChanges: def(
    'liquidityChanges',
    'GET',
    '/v1/dex/liquidity-change/list',
    'Basic + keyless',
    'LP adds and removes per maker',
  ),
  security: def('security', 'GET', '/v1/dex/security/detail', 'Basic + keyless', 'Safety gate'),
  token: def(
    'token',
    'GET',
    '/v1/dex/token',
    'Basic + keyless',
    'Token metadata, buy and sell windows (evidence run only)',
  ),
  holders: def('holders', 'GET', '/v1/dex/holders/count', 'Basic + keyless', 'Holder count'),
  holderTrend: def('holderTrend', 'GET', '/v1/dex/holders/trend/list', 'Startup', 'Holder trend'),
  trending: def('trending', 'POST', '/v1/dex/tokens/trending/list', 'Startup', 'Frenzy tag'),
  newTokens: def('newTokens', 'POST', '/v1/dex/new/list', 'Startup', 'Too-new tag'),
  meme: def('meme', 'POST', '/v1/dex/meme/list', 'Startup', 'Meme context tag (never changes a class)'),
  gainers: def('gainers', 'POST', '/v1/dex/gainer-loser/list', 'Startup', 'Gainer context tag'),
  batchPrice: def('batchPrice', 'POST', '/v1/dex/token/price/batch', 'Startup', 'Batch prices (evidence run only)'),
  fearGreed: def('fearGreed', 'GET', '/v3/fear-and-greed/latest', 'Basic + keyless', 'Market regime'),
  globalMetrics: def('globalMetrics', 'GET', '/v1/global-metrics/quotes/latest', 'Basic + keyless', 'Market regime'),
  altSeason: def('altSeason', 'GET', '/v1/altcoin-season-index/latest', 'Basic + keyless', 'Market regime'),
  quotes: def('quotes', 'GET', '/v3/cryptocurrency/quotes/latest', 'Basic + keyless', 'Native coin context'),
  // The brief named v2; CMC now marks v2 deprecated in favour of v5.
  ohlcv: def('ohlcv', 'GET', '/v5/cryptocurrency/ohlcv/historical', 'Startup', 'Native coin 30-day trend'),
  keyInfo: def('keyInfo', 'GET', '/v1/key/info', 'Basic', 'Rate limit of the key'),
} as const satisfies Record<string, EndpointDef>;

export const WS_CHANNELS = [
  { channel: 'onchain@liquidity_event', plan: 'Startup', purpose: 'Live LP adds, removes, migrations' },
  { channel: 'onchain@pool_metric', plan: 'Startup', purpose: 'Live pool volume windows' },
  { channel: 'onchain@kline', plan: 'Startup', purpose: 'Live price for band-break alerts' },
] as const;

const MIN = 60;

export const getPlatforms = (cmc: CmcClient) =>
  cmc.call(ENDPOINTS.platforms, { schema: s.platformListSchema, ttlSec: 24 * 60 * MIN });

export interface SpotPairQuery {
  dex: string;
  limit: number;
  scrollId?: string | undefined;
  liquidityMin: number;
  volumeMin: number;
}

export const getSpotPairs = (cmc: CmcClient, chain: ChainConfig, q: SpotPairQuery) =>
  cmc.call(ENDPOINTS.spotPairs, {
    params: {
      network_slug: chain.slug,
      dex_slug: q.dex,
      sort: 'volume_24h',
      sort_dir: 'desc',
      limit: q.limit,
      liquidity_min: q.liquidityMin,
      volume_24h_min: q.volumeMin,
      scroll_id: q.scrollId,
    },
    schema: s.spotPairsSchema,
    // A cursor is new on every scan, so a cached later page would never be read again.
    ...(q.scrollId ? {} : { ttlSec: 5 * MIN }),
    essential: true,
  });

export const getPairQuote = (cmc: CmcClient, chain: ChainConfig, pool: string) =>
  cmc.call(ENDPOINTS.pairQuote, {
    params: { network_slug: chain.slug, contract_address: pool },
    schema: s.spotPairsSchema,
    ttlSec: MIN,
    essential: true,
  });

export const getTokenPools = (cmc: CmcClient, chain: ChainConfig, token: string) =>
  cmc.call(ENDPOINTS.tokenPools, {
    params: { platform: chain.slug, address: token, size: 100 },
    schema: s.tokenPoolsSchema,
    ttlSec: 60 * MIN,
  });

export interface CandleQuery {
  address: string;
  interval: string;
  limit: number;
  /** Milliseconds. Keyless rejects windows (1013), so leave unset there. */
  from?: number | undefined;
  to?: number | undefined;
}

export const getCandles = (cmc: CmcClient, chain: ChainConfig, q: CandleQuery) =>
  cmc.call(ENDPOINTS.candles, {
    params: {
      platform: chain.slug,
      address: q.address,
      interval: q.interval,
      unit: 'usd',
      limit: q.limit,
      from: q.from,
      to: q.to,
    },
    schema: s.candlesSchema,
    ttlSec: 30 * MIN,
  });

export interface LiquidityQuery {
  token: string;
  limit: number;
  minVolume?: number | undefined;
  startTime?: number | undefined;
  endTime?: number | undefined;
  lastId?: string | undefined;
  maker?: string | undefined;
  ttlSec?: number;
}

export const getLiquidityChanges = (cmc: CmcClient, chain: ChainConfig, q: LiquidityQuery) =>
  cmc.call(ENDPOINTS.liquidityChanges, {
    params: {
      platform: chain.slug,
      address: q.token,
      sortBy: 'ts',
      sortType: 'desc',
      limit: q.limit,
      minVolume: q.minVolume,
      startTime: q.startTime,
      endTime: q.endTime,
      lastId: q.lastId,
      maker: q.maker,
    },
    schema: s.liquidityChangesSchema,
    ...(q.lastId ? {} : { ttlSec: q.ttlSec ?? 30 * MIN }),
  });

export const getSecurity = (cmc: CmcClient, chain: ChainConfig, token: string) =>
  cmc.call(ENDPOINTS.security, {
    params: { platformName: chain.slug, address: token },
    schema: s.securitySchema,
    ttlSec: 6 * 60 * MIN,
  });

export const getToken = (cmc: CmcClient, chain: ChainConfig, token: string) =>
  cmc.call(ENDPOINTS.token, {
    params: { platform: chain.slug, address: token },
    schema: s.tokenSchema,
    ttlSec: 5 * MIN,
  });

/** `address` returns error 4002 here; this endpoint wants `tokenAddress`. */
export const getHolders = (cmc: CmcClient, chain: ChainConfig, token: string) =>
  cmc.call(ENDPOINTS.holders, {
    params: { platform: chain.slug, tokenAddress: token },
    schema: s.holdersCountSchema,
    ttlSec: 60 * MIN,
  });

export const getHolderTrend = (cmc: CmcClient, chain: ChainConfig, token: string, days = 7) =>
  cmc.call(ENDPOINTS.holderTrend, {
    params: {
      platform: chain.slug,
      tokenAddress: token,
      interval: '1d',
      from: cmc.clock() - days * 86_400_000,
      to: cmc.clock(),
      limit: days,
    },
    schema: s.holderTrendSchema,
    ttlSec: 6 * 60 * MIN,
  });

const board = (chain: ChainConfig) => ({ platformIds: String(chain.platformId), interval: '24h', pageSize: 100 });

export const getTrending = (cmc: CmcClient, chain: ChainConfig) =>
  cmc.call(ENDPOINTS.trending, { body: board(chain), schema: s.leaderboardSchema, ttlSec: 10 * MIN });
export const getNewTokens = (cmc: CmcClient, chain: ChainConfig) =>
  cmc.call(ENDPOINTS.newTokens, { body: board(chain), schema: s.leaderboardSchema, ttlSec: 10 * MIN });
export const getGainers = (cmc: CmcClient, chain: ChainConfig) =>
  cmc.call(ENDPOINTS.gainers, { body: board(chain), schema: s.leaderboardSchema, ttlSec: 10 * MIN });
export const getMemes = (cmc: CmcClient) =>
  cmc.call(ENDPOINTS.meme, { body: { limit: 100 }, schema: s.memeSchema, ttlSec: 10 * MIN });

export const getBatchPrices = (cmc: CmcClient, chain: ChainConfig, tokens: readonly string[]) =>
  cmc.call(ENDPOINTS.batchPrice, {
    body: { tokens: tokens.map((address) => ({ platform: chain.slug, address })) },
    schema: s.batchPriceSchema,
    ttlSec: 20,
  });

const regime = { ttlSec: 10 * MIN, essential: true } as const;

export const getFearGreed = (cmc: CmcClient) => cmc.call(ENDPOINTS.fearGreed, { schema: s.fearGreedSchema, ...regime });
export const getGlobalMetrics = (cmc: CmcClient) =>
  cmc.call(ENDPOINTS.globalMetrics, { params: { convert: 'USD' }, schema: s.globalMetricsSchema, ...regime });
export const getAltSeason = (cmc: CmcClient) => cmc.call(ENDPOINTS.altSeason, { schema: s.altSeasonSchema, ...regime });
export const getNativeQuote = (cmc: CmcClient, chain: ChainConfig) =>
  cmc.call(ENDPOINTS.quotes, { params: { id: chain.nativeUcid }, schema: s.quotesSchema, ...regime });
export const getNativeOhlcv = (cmc: CmcClient, chain: ChainConfig) =>
  cmc.call(ENDPOINTS.ohlcv, {
    params: { id: chain.nativeUcid, interval: '1d', count: 30 },
    schema: s.ohlcvSchema,
    ttlSec: 60 * MIN,
  });
export const getKeyInfo = (cmc: CmcClient) =>
  cmc.call(ENDPOINTS.keyInfo, { schema: s.keyInfoSchema, ttlSec: 60 * MIN, essential: true });
