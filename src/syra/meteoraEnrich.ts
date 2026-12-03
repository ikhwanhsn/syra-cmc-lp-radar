import { z } from 'zod';
import { num } from '../cmc/schemas.js';
import { EXCERPT_LIMIT, sha256, type Receipt, type ReceiptStore } from '../cmc/receipts.js';

/** Optional non-CMC enrichment: CMC has no bin step or fee tier. Off by default. */
export const METEORA_BASE = 'https://dlmm.datapi.meteora.ag';

const schema = z.looseObject({
  pool_config: z.looseObject({ bin_step: num, base_fee_pct: num }),
  tvl: num,
  fees: z.looseObject({ '24h': num }).optional(),
});

export interface MeteoraInfo {
  source: 'non-CMC';
  binStep: number | null;
  baseFeePct: number | null;
  tvlUsd: number | null;
  fees24hUsd: number | null;
  feeTvlPct: number | null;
  receiptId: string;
}

export async function fetchMeteora(
  pool: string,
  receipts: ReceiptStore,
  fetchImpl: typeof fetch = fetch,
): Promise<MeteoraInfo> {
  const path = `/pools/${encodeURIComponent(pool)}`;
  const started = Date.now();
  const response = await fetchImpl(`${METEORA_BASE}${path}`, { signal: AbortSignal.timeout(10_000) });
  const text = await response.text();
  const receipt: Receipt = receipts.add({
    id: receipts.nextId(),
    endpoint: `${METEORA_BASE}${path}`,
    method: 'GET',
    params: {},
    mode: 'non-cmc',
    httpStatus: response.status,
    cmcStatus: null,
    fetchedAt: new Date().toISOString(),
    latencyMs: Date.now() - started,
    cache: 'live',
    sha256: sha256(text),
    excerpt: text.slice(0, EXCERPT_LIMIT),
  });
  if (!response.ok) throw new Error(`Meteora answered HTTP ${response.status}`);
  const data = schema.parse(JSON.parse(text));
  const fees = data.fees?.['24h'] ?? null;
  return {
    source: 'non-CMC',
    binStep: data.pool_config.bin_step,
    baseFeePct: data.pool_config.base_fee_pct,
    tvlUsd: data.tvl,
    fees24hUsd: fees,
    feeTvlPct: fees !== null && data.tvl ? (fees / data.tvl) * 100 : null,
    receiptId: receipt.id,
  };
}
