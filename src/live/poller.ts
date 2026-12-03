import type { CmcClient } from '../cmc/client.js';
import { getLiquidityChanges, getPairQuote } from '../cmc/endpoints.js';
import type { ChainConfig } from '../config.js';
import { dexOf, toEvents } from '../core/lpFlow.js';
import { MIN_EVENT_USD } from '../core/enrich.js';
import { toPool } from '../core/universe.js';
import type { LpEvent } from '../core/types.js';
import type { WatchEntry } from './watchlist.js';

export const POLL_MS = 60_000;
export const POLL_TOKENS = 10;

/** Basic and keyless fallback: at most ten watchlist tokens, once a minute. */
export async function pollOnce(
  cmc: CmcClient,
  chain: ChainConfig,
  entries: readonly WatchEntry[],
  handlers: {
    onEvent: (event: LpEvent) => void;
    onPrice: (token: string, price: number, receiptId: string) => void;
    onError: (message: string) => void;
  },
): Promise<void> {
  const tokens = [...new Set(entries.map((entry) => entry.token))].slice(0, POLL_TOKENS);
  for (const token of tokens) {
    try {
      const { data, receipt } = await getLiquidityChanges(cmc, chain, {
        token,
        limit: 50,
        minVolume: MIN_EVENT_USD,
        ttlSec: 30,
      });
      const events = toEvents(data.data.lcs, token, dexOf(chain, chain.defaultDex), receipt.id);
      for (const event of events.reverse()) handlers.onEvent(event);
    } catch (error) {
      handlers.onError((error as Error).message);
    }
  }
  for (const entry of entries.filter((item) => item.bandBottom !== undefined).slice(0, POLL_TOKENS)) {
    try {
      const { data, receipt } = await getPairQuote(cmc, chain, entry.pool);
      const row = data.data[0];
      const price = row ? toPool(row, chain, receipt).priceUsd.value : null;
      if (price !== null) handlers.onPrice(entry.token, price, receipt.id);
    } catch (error) {
      handlers.onError((error as Error).message);
    }
  }
}
