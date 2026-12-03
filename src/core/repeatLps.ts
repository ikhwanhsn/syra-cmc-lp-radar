import { RULES } from './rules.js';
import type { LpEvent, RepeatLp, RepeatLpPresence } from './types.js';

/** Wallets that added liquidity in at least three different tokens inside the window. */
export function findRepeatLps(
  events: readonly LpEvent[],
  symbols: ReadonlyMap<string, string>,
  now: number,
): RepeatLp[] {
  const since = now - RULES.repeatLp.windowHours * 3_600_000;
  const wallets = new Map<string, LpEvent[]>();
  for (const event of events) {
    if (event.ts < since || !event.maker || event.type === 'migrate') continue;
    const list = wallets.get(event.maker);
    if (list) list.push(event);
    else wallets.set(event.maker, [event]);
  }

  const found: RepeatLp[] = [];
  for (const [wallet, list] of wallets) {
    const addedTokens = new Set(list.filter((event) => event.type === 'add').map((event) => event.token));
    if (addedTokens.size < RULES.repeatLp.minTokens) continue;
    const perToken = new Map<string, RepeatLp['tokens'][number]>();
    let adds = 0;
    let removes = 0;
    let netUsd = 0;
    for (const event of list) {
      const entry = perToken.get(event.token) ?? {
        address: event.token,
        symbol: symbols.get(event.token) ?? '?',
        addUsd: 0,
        removeUsd: 0,
        lastTs: 0,
      };
      if (event.type === 'add') {
        adds += 1;
        entry.addUsd += event.usd;
        netUsd += event.usd;
      } else {
        removes += 1;
        entry.removeUsd += event.usd;
        netUsd -= event.usd;
      }
      entry.lastTs = Math.max(entry.lastTs, event.ts);
      perToken.set(event.token, entry);
    }
    found.push({
      wallet,
      tokens: [...perToken.values()].sort((a, b) => b.lastTs - a.lastTs),
      tokenCount: addedTokens.size,
      adds,
      removes,
      netUsd,
      receiptIds: [...new Set(list.map((event) => event.receiptId))],
    });
  }
  return found
    .sort((a, b) => b.tokenCount - a.tokenCount || b.adds - a.adds || a.wallet.localeCompare(b.wallet))
    .slice(0, RULES.repeatLp.top);
}

/**
 * A repeat LP counts as present when their latest event on this token and quote is an add.
 * We see flows, not balances, so this is an inference.
 */
export function presence(events: readonly LpEvent[], repeat: ReadonlySet<string>, now: number): RepeatLpPresence {
  const latest = new Map<string, LpEvent>();
  const receiptIds = new Set<string>();
  let netUsd24h = 0;
  for (const event of events) {
    if (!repeat.has(event.maker) || event.type === 'migrate') continue;
    receiptIds.add(event.receiptId);
    const known = latest.get(event.maker);
    if (!known || event.ts > known.ts) latest.set(event.maker, event);
    if (event.ts >= now - 24 * 3_600_000) netUsd24h += event.type === 'add' ? event.usd : -event.usd;
  }
  const wallets = [...latest.values()].filter((event) => event.type === 'add').map((event) => event.maker);
  return { present: wallets.length, netUsd24h, wallets, receiptIds: [...receiptIds] };
}
