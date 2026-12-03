import { usd } from '../core/metric.js';
import type { LpEvent } from '../core/types.js';

export type AlertType = 'LP_EXODUS' | 'FRENZY_HEAT' | 'BAND_BREAK' | 'REPEAT_LP_ADD';

export interface Alert {
  id: string;
  type: AlertType;
  ts: number;
  pool: string;
  token: string;
  symbol: string;
  message: string;
  exitPlan: string;
  source: 'LIVE' | 'POLLING' | 'RECORDED';
  receiptIds: string[];
}

export interface AlertPool {
  pool: string;
  token: string;
  quote: string;
  symbol: string;
  liquidityUsd: number | null;
  bandBottom?: number | undefined;
  bandTop?: number | undefined;
}

export const ALERT_RULES = {
  exodusPct: 20,
  exodusRepeatUsd: 5_000,
  exodusWindowMs: 15 * 60_000,
  frenzyMultiple: 3,
  frenzyMin24hUsd: 10_000,
  repeatAddWallets: 2,
  repeatAddWindowMs: 30 * 60_000,
  cooldownMs: 15 * 60_000,
} as const;

const EXIT: Record<AlertType, string> = {
  LP_EXODUS: 'Liquidity is leaving fast. Consider removing yours before depth gets thinner.',
  FRENZY_HEAT: 'Volume is spiking. Expect fast price moves: tighten your exit or step out.',
  BAND_BREAK: 'Price is below your band, so you now hold only the token. The plan is to exit and not hold it.',
  REPEAT_LP_ADD: 'Information only: repeat LPs are adding. It is not a signal to follow them.',
};

/** Pure and event-time based: the same events always give the same alerts. */
export class AlertEngine {
  private readonly pools = new Map<string, AlertPool>();
  private readonly events = new Map<string, LpEvent[]>();
  private readonly lastFired = new Map<string, number>();
  private repeat: ReadonlySet<string> = new Set();

  constructor(
    private readonly onAlert: (alert: Alert) => void,
    private readonly rules: typeof ALERT_RULES = ALERT_RULES,
  ) {}

  setPools(pools: readonly AlertPool[]): void {
    this.pools.clear();
    for (const pool of pools) this.pools.set(pool.pool, pool);
  }

  setRepeatLps(wallets: Iterable<string>): void {
    this.repeat = new Set(wallets);
  }

  private fire(
    type: AlertType,
    pool: AlertPool,
    ts: number,
    message: string,
    source: Alert['source'],
    receiptIds: string[],
  ): void {
    const key = `${type}:${pool.pool}`;
    const last = this.lastFired.get(key);
    if (last !== undefined && ts - last < this.rules.cooldownMs) return;
    this.lastFired.set(key, ts);
    this.onAlert({
      id: `${key}:${ts}`,
      type,
      ts,
      pool: pool.pool,
      token: pool.token,
      symbol: pool.symbol,
      message,
      exitPlan: EXIT[type],
      source,
      receiptIds: [...new Set(receiptIds)],
    });
  }

  onLpEvent(event: LpEvent, source: Alert['source']): void {
    if (event.type === 'migrate') return;
    const groupKey = `${event.token}:${event.quote}`;
    const keepFrom = event.ts - Math.max(this.rules.exodusWindowMs, this.rules.repeatAddWindowMs);
    const list = (this.events.get(groupKey) ?? []).filter((item) => item.ts >= keepFrom);
    if (list.some((item) => item.id === event.id)) return;
    list.push(event);
    this.events.set(groupKey, list);

    // CMC events carry no pool address: alert the most liquid watched pool of this token and quote,
    // and compare with the liquidity of all watched pools in the group.
    const group = [...this.pools.values()].filter((pool) => pool.token === event.token && pool.quote === event.quote);
    const main = [...group].sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))[0];
    if (!main) return;
    const groupLiquidity = group.reduce((sum, pool) => sum + (pool.liquidityUsd ?? 0), 0);

    const recent = list.filter((item) => item.ts > event.ts - this.rules.exodusWindowMs && item.ts <= event.ts);
    const removes = recent.filter((item) => item.type === 'remove');
    const removed = removes.reduce((sum, item) => sum + item.usd, 0);
    const pct = groupLiquidity > 0 ? (removed / groupLiquidity) * 100 : 0;
    const repeatNet = recent
      .filter((item) => this.repeat.has(item.maker))
      .reduce((sum, item) => sum + (item.type === 'remove' ? item.usd : -item.usd), 0);
    if (event.type === 'remove' && (pct >= this.rules.exodusPct || repeatNet >= this.rules.exodusRepeatUsd)) {
      const why =
        pct >= this.rules.exodusPct
          ? `${usd(removed)} removed in 15 min, ${pct.toFixed(0)}% of ${usd(groupLiquidity)} tracked liquidity`
          : `repeat LPs removed a net ${usd(repeatNet)} in 15 min`;
      this.fire(
        'LP_EXODUS',
        main,
        event.ts,
        `${main.symbol}: ${why}`,
        source,
        removes.map((item) => item.receiptId),
      );
    }

    if (event.type === 'add' && this.repeat.has(event.maker)) {
      const adds = list.filter(
        (item) =>
          item.type === 'add' &&
          this.repeat.has(item.maker) &&
          item.ts > event.ts - this.rules.repeatAddWindowMs &&
          item.ts <= event.ts,
      );
      const wallets = new Set(adds.map((item) => item.maker));
      if (wallets.size >= this.rules.repeatAddWallets) {
        const total = adds.reduce((sum, item) => sum + item.usd, 0);
        this.fire(
          'REPEAT_LP_ADD',
          main,
          event.ts,
          `${main.symbol}: ${wallets.size} repeat LPs added ${usd(total)} in 30 min`,
          source,
          adds.map((item) => item.receiptId),
        );
      }
    }
  }

  onPoolVolume(
    pool: string,
    hourUsd: number,
    dayUsd: number,
    ts: number,
    source: Alert['source'],
    receiptIds: string[],
  ): void {
    const entry = this.pools.get(pool);
    if (!entry || dayUsd < this.rules.frenzyMin24hUsd) return;
    const multiple = hourUsd / (dayUsd / 24);
    if (multiple > this.rules.frenzyMultiple) {
      this.fire(
        'FRENZY_HEAT',
        entry,
        ts,
        `${entry.symbol}: last hour volume ${usd(hourUsd)} is ${multiple.toFixed(1)}x the 24h hourly average`,
        source,
        receiptIds,
      );
    }
  }

  onPrice(token: string, price: number, ts: number, source: Alert['source'], receiptIds: string[]): void {
    for (const pool of this.pools.values()) {
      if (pool.token !== token || pool.bandBottom === undefined || price >= pool.bandBottom) continue;
      this.fire(
        'BAND_BREAK',
        pool,
        ts,
        `${pool.symbol}: price $${price.toPrecision(4)} is below your band bottom $${pool.bandBottom.toPrecision(4)}`,
        source,
        receiptIds,
      );
    }
  }
}
