import type { LiquidityChangeRow } from '../cmc/schemas.js';
import { sameAddress, type ChainConfig } from '../config.js';
import type { LpEvent, LpFlow } from './types.js';

const HOUR = 3_600_000;

/** Keeps rows of one DEX and turns CMC's signed, short-key rows into LP events. */
export function toEvents(
  rows: readonly LiquidityChangeRow[],
  token: string,
  dex: { label: string; exchangeId?: number },
  receiptId: string,
): LpEvent[] {
  const events: LpEvent[] = [];
  for (const row of rows) {
    const sameDex = dex.exchangeId !== undefined ? row.eid === dex.exchangeId : row.en === dex.label;
    if (!sameDex || row.ts === null || row.tu === null) continue;
    if (row.tp !== 'add' && row.tp !== 'remove' && row.tp !== 'migrate') continue;
    events.push({
      id: `${row.txn}:${row.lgid}`,
      ts: row.ts,
      type: row.tp,
      token,
      quote: sameAddress(row.t0a, token) ? row.t1a : row.t0a,
      usd: Math.abs(row.tu),
      maker: row.m,
      tx: row.txn,
      receiptId,
    });
  }
  return events;
}

export function dedupe(events: readonly LpEvent[]): LpEvent[] {
  const byId = new Map<string, LpEvent>();
  for (const event of events) if (!byId.has(event.id)) byId.set(event.id, event);
  return [...byId.values()].sort((a, b) => b.ts - a.ts);
}

export interface FlowContext {
  now: number;
  /** Timestamp of the oldest row fetched, or null when the whole history was fetched. */
  oldestFetched: number | null;
  /** Liquidity of all pools that share these events. */
  groupLiquidityUsd: number | null;
  sharedPools: number;
  receiptIds: string[];
}

export function summarizeFlow(events: readonly LpEvent[], ctx: FlowContext): LpFlow {
  const since = ctx.now - 24 * HOUR;
  const flow: LpFlow = {
    adds: 0,
    removes: 0,
    addUsd: 0,
    removeUsd: 0,
    netUsd: 0,
    makers: 0,
    largestRemoveUsd: 0,
    largestRemovePct: null,
    netOutflowPct: null,
    coverageHours: 24,
    complete: true,
    sharedPools: ctx.sharedPools,
    receiptIds: ctx.receiptIds,
  };
  const makers = new Set<string>();
  for (const event of events) {
    if (event.ts < since) continue;
    if (event.type === 'add') {
      flow.adds += 1;
      flow.addUsd += event.usd;
    } else if (event.type === 'remove') {
      flow.removes += 1;
      flow.removeUsd += event.usd;
      flow.largestRemoveUsd = Math.max(flow.largestRemoveUsd, event.usd);
    }
    makers.add(event.maker);
  }
  flow.netUsd = flow.addUsd - flow.removeUsd;
  flow.makers = makers.size;
  if (ctx.oldestFetched !== null && ctx.oldestFetched > since) {
    flow.complete = false;
    flow.coverageHours = Math.max(0, (ctx.now - ctx.oldestFetched) / HOUR);
  }
  if (ctx.groupLiquidityUsd && ctx.groupLiquidityUsd > 0) {
    flow.largestRemovePct = (flow.largestRemoveUsd / ctx.groupLiquidityUsd) * 100;
    flow.netOutflowPct = (-flow.netUsd / ctx.groupLiquidityUsd) * 100;
  }
  return flow;
}

export const eventsForQuote = (events: readonly LpEvent[], quote: string): LpEvent[] =>
  events.filter((event) => sameAddress(event.quote, quote));

export function dexOf(chain: ChainConfig, slug: string): { label: string; exchangeId?: number } {
  return chain.dexes[slug] ?? { label: slug };
}
