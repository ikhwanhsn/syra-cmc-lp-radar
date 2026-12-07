import type { CmcClient } from '../cmc/client.js';
import { getPairQuote, getSpotPairs } from '../cmc/endpoints.js';
import type { Receipt } from '../cmc/receipts.js';
import type { SpotPair } from '../cmc/schemas.js';
import { quoteSymbol, type ChainConfig } from '../config.js';
import { derived, direct, missing } from './metric.js';
import { RULES } from './rules.js';
import type { UniversePool, UniverseStats } from './types.js';

// Token names are free text set by whoever launched the token. Slurs are masked for display;
// the receipt still holds the raw CMC response.
const SLURS = /\b(n[i1]gg(?:a|er|az?|uh)s?|f[a@]gg?(?:ot)?s?|k[i1]kes?|ch[i1]nks?|retards?)\b/gi;

export function cleanName(name: string): string {
  return name.replace(SLURS, (word) => `${word[0]}${'*'.repeat(word.length - 1)}`);
}

export function toPool(row: SpotPair, chain: ChainConfig, receipt: Receipt): UniversePool {
  const quote = row.quote[0] as SpotPair['quote'][number];
  const baseIsQuoteAsset = quoteSymbol(chain, row.base_asset_contract_address) !== undefined;
  const quoteIsQuoteAsset = quoteSymbol(chain, row.quote_asset_contract_address) !== undefined;
  const kind =
    baseIsQuoteAsset && quoteIsQuoteAsset
      ? 'QUOTE_ONLY'
      : baseIsQuoteAsset || quoteIsQuoteAsset
        ? 'RUNNER'
        : 'NO_QUOTE';
  const targetIsBase = !(baseIsQuoteAsset && !quoteIsQuoteAsset);

  const base = {
    address: row.base_asset_contract_address,
    symbol: row.base_asset_symbol,
    name: cleanName(row.base_asset_name),
  };
  const other = {
    address: row.quote_asset_contract_address,
    symbol: row.quote_asset_symbol,
    name: cleanName(row.quote_asset_name),
  };

  const liquidity = quote.liquidity;
  const volume = quote.volume_24h;
  const turnover = liquidity && liquidity > 0 && volume !== null ? volume / liquidity : null;
  let suspect: string | null = null;
  if (!liquidity || liquidity <= 0) suspect = 'CMC reports zero liquidity with trading volume';
  else if (turnover !== null && turnover > RULES.suspectTurnover) {
    suspect = `24h volume is ${Math.round(turnover)}x liquidity`;
  }

  const inverted = 'CMC prices this pair in the quote asset';
  // The pair is listed as quote/target, so derive the target price from the cross rate.
  const targetPrice = targetIsBase
    ? quote.price
    : quote.price !== null && quote.price_by_quote_asset
      ? quote.price / quote.price_by_quote_asset
      : null;

  return {
    address: row.contract_address,
    name: row.name,
    chain: chain.id,
    dex: row.dex_slug,
    kind,
    target: targetIsBase ? base : other,
    quote: targetIsBase ? other : base,
    targetIsBase,
    priceUsd: targetIsBase ? direct(targetPrice, 'usd', receipt) : derived(targetPrice, 'usd', [receipt.id], inverted),
    // CMC sends a fraction (0.05 = 5%), and it describes the base asset.
    change24h: targetIsBase
      ? derived(quote.percent_change_price_24h === null ? null : quote.percent_change_price_24h * 100, 'pct', [
          receipt.id,
        ])
      : missing('pct', inverted),
    liquidity: direct(liquidity, 'usd', receipt),
    volume24h: direct(volume, 'usd', receipt),
    turnover: derived(turnover, 'x', [receipt.id], '24h volume / liquidity (CMC-native proxy for fee/TVL)'),
    suspect,
    receiptIds: [receipt.id],
  };
}

export interface UniverseResult {
  pools: UniversePool[];
  stats: UniverseStats;
  receiptIds: string[];
  errors: string[];
}

const PAGE = 100;

export async function fetchUniverse(
  cmc: CmcClient,
  chain: ChainConfig,
  options: { dex: string; count: number; liquidityMin: number; volumeMin: number },
): Promise<UniverseResult> {
  const pools = new Map<string, UniversePool>();
  const stats: UniverseStats = {
    fetched: 0,
    zeroLiquidity: 0,
    turnoverAbove200: 0,
    belowLiquidityMin: 0,
    createdAtNull: 0,
    quoteOnly: 0,
    noQuote: 0,
  };
  const receiptIds: string[] = [];
  const errors: string[] = [];
  let scrollId: string | undefined;

  for (let page = 0; page < Math.ceil(options.count / PAGE); page++) {
    let result: Awaited<ReturnType<typeof getSpotPairs>>;
    try {
      result = await getSpotPairs(cmc, chain, {
        dex: options.dex,
        limit: PAGE,
        scrollId,
        liquidityMin: options.liquidityMin,
        volumeMin: options.volumeMin,
      });
    } catch (error) {
      if (page === 0) throw error;
      errors.push(`page ${page + 1}: ${(error as Error).message}`);
      break;
    }
    const { data, receipt } = result;
    receiptIds.push(receipt.id);
    for (const row of data.data) {
      if (pools.has(row.contract_address)) continue;
      const pool = toPool(row, chain, receipt);
      const liquidity = pool.liquidity.value ?? 0;
      stats.fetched += 1;
      if (liquidity <= 0) stats.zeroLiquidity += 1;
      else if ((pool.turnover.value ?? 0) > RULES.suspectTurnover) stats.turnoverAbove200 += 1;
      // liquidity_min is sent, but rows below it still come back on keyless.
      if (liquidity < options.liquidityMin) stats.belowLiquidityMin += 1;
      if (!row.created_at) stats.createdAtNull += 1;
      if (pool.kind === 'QUOTE_ONLY') stats.quoteOnly += 1;
      if (pool.kind === 'NO_QUOTE') stats.noQuote += 1;
      pools.set(pool.address, pool);
    }
    scrollId = data.data.at(-1)?.scroll_id || undefined;
    if (!scrollId || data.data.length < PAGE) break;
  }

  return { pools: [...pools.values()], stats, receiptIds, errors };
}

export async function fetchPool(cmc: CmcClient, chain: ChainConfig, address: string): Promise<UniversePool | null> {
  const { data, receipt } = await getPairQuote(cmc, chain, address);
  const row = data.data[0];
  return row ? toPool(row, chain, receipt) : null;
}

/** Pools worth spending enrichment calls on, most active first. */
export function eligible(
  pools: readonly UniversePool[],
  limits: { liquidityMin: number; volumeMin: number },
): UniversePool[] {
  return pools
    .filter(
      (pool) =>
        pool.kind === 'RUNNER' &&
        pool.suspect === null &&
        (pool.liquidity.value ?? 0) >= limits.liquidityMin &&
        (pool.volume24h.value ?? 0) >= limits.volumeMin,
    )
    .sort((a, b) => (b.turnover.value ?? 0) - (a.turnover.value ?? 0));
}
