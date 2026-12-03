import { z } from 'zod';

/** CMC sends numbers as numbers, as strings, as "" or as null, depending on the endpoint. */
export const num = z
  .union([z.number(), z.string()])
  .nullish() // Zod 4 treats a missing key as an error unless the schema itself is optional
  .transform((value): number | null => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  });

const str = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) => (value === null || value === undefined ? '' : String(value)));

const bool = z
  .boolean()
  .nullish()
  .transform((value) => value === true);

const envelope = <T extends z.ZodType>(data: T) => z.looseObject({ data });
const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullish()
    .transform((value) => value ?? []);

export const platformListSchema = envelope(list(z.looseObject({ id: num, n: str, dn: str })));

export const spotPairSchema = z.looseObject({
  contract_address: z.string(),
  name: str,
  scroll_id: str,
  base_asset_symbol: str,
  base_asset_name: str,
  base_asset_contract_address: str,
  quote_asset_symbol: str,
  quote_asset_name: str,
  quote_asset_contract_address: str,
  dex_id: str,
  dex_slug: str,
  created_at: z.string().nullish(),
  last_updated: str,
  quote: z
    .array(
      z.looseObject({
        price: num,
        price_by_quote_asset: num,
        volume_24h: num,
        liquidity: num,
        percent_change_price_24h: num,
      }),
    )
    .min(1),
});
export const spotPairsSchema = envelope(list(spotPairSchema));
export type SpotPair = z.output<typeof spotPairSchema>;

/** Some pools miss one side (no t0 or t1), so a missing token reads as empty strings. */
const poolToken = z
  .looseObject({ addr: str, sym: str, liqUsd: num })
  .nullish()
  .transform((value) => value ?? { addr: '', sym: '', liqUsd: null });
export const tokenPoolSchema = z.looseObject({
  addr: str,
  v24: num,
  pubAt: num,
  liqUsd: num,
  exid: num,
  exn: str,
  t0: poolToken,
  t1: poolToken,
});
export const tokenPoolsSchema = envelope(list(tokenPoolSchema));
export type TokenPool = z.output<typeof tokenPoolSchema>;

/** [open, high, low, close, volume, timestamp, traders]. Docs say seconds; the API returns ms. */
export const candlesSchema = envelope(
  list(
    z
      .array(num)
      .min(6)
      .transform((row) => {
        const ts = row[5] ?? 0;
        return {
          open: row[0] ?? 0,
          high: row[1] ?? 0,
          low: row[2] ?? 0,
          close: row[3] ?? 0,
          volume: row[4] ?? 0,
          ts: ts > 0 && ts < 1e12 ? ts * 1000 : ts,
        };
      }),
  ),
).transform((value) => ({
  data: value.data.filter((candle) => candle.ts > 0 && candle.close > 0).sort((a, b) => a.ts - b.ts),
}));
export interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ts: number;
}

export const liquidityChangeSchema = z.looseObject({
  ts: num,
  tp: str,
  eid: num,
  en: str,
  t0a: str,
  t1a: str,
  t0s: str,
  t1s: str,
  a0: num,
  a1: num,
  /** Signed USD value: removes are negative. */
  tu: num,
  m: str,
  txn: str,
  lgid: str,
});
export const liquidityChangesSchema = envelope(z.looseObject({ lastId: str, lcs: list(liquidityChangeSchema) }));
export type LiquidityChangeRow = z.output<typeof liquidityChangeSchema>;

export const securitySchema = envelope(
  list(
    z.looseObject({
      securityLevel: str,
      securityItems: list(z.looseObject({ code: str, riskCode: str, riskyLevel: str, isHit: bool, des: str })),
    }),
  ),
);

export const tokenSchema = envelope(
  z.looseObject({
    n: str,
    sym: str,
    addr: str,
    pubAt: num,
    mcap: num,
    liqUsd: num,
    p: num,
    sts: list(z.looseObject({ tp: str, vu: num, nb: num, ns: num, bvu: num, svu: num, pc: num, ut: num })),
  }),
);

export const holdersCountSchema = envelope(z.looseObject({ count: num }));
export const holderTrendSchema = envelope(list(z.looseObject({ ts: num, holders: num })));

export const leaderboardSchema = envelope(
  z.looseObject({ leaderboardList: list(z.looseObject({ addr: str, sym: str })) }),
);
const memeList = list(z.looseObject({ addr: str, sym: str }));
export const memeSchema = envelope(
  z.looseObject({ newCreations: memeList, aboutGraduates: memeList, graduates: memeList }),
);

export const batchPriceSchema = envelope(list(z.looseObject({ a: str, p: num, l: num, v24h: num, pc24h: num })));

export const fearGreedSchema = envelope(z.looseObject({ value: num, value_classification: str }));
export const globalMetricsSchema = envelope(
  z.looseObject({
    btc_dominance: num,
    quote: z.looseObject({
      USD: z.looseObject({
        total_market_cap: num,
        total_market_cap_yesterday_percentage_change: num,
      }),
    }),
  }),
);
export const altSeasonSchema = envelope(z.looseObject({ altcoin_index: num }));
export const quotesSchema = envelope(
  z
    .array(
      z.looseObject({
        symbol: str,
        quote: z
          .array(
            z.looseObject({
              price: num,
              percent_change_24h: num,
              percent_change_7d: num,
              percent_change_30d: num,
            }),
          )
          .min(1),
      }),
    )
    .min(1),
);
/** v5 rows: [open, high, low, close, volume, market cap, open time, ...]. */
export const ohlcvSchema = envelope(
  list(
    z
      .array(z.unknown())
      .min(7)
      .transform((row) => ({
        open: Number(row[0]),
        high: Number(row[1]),
        low: Number(row[2]),
        close: Number(row[3]),
        time: String(row[6]),
      })),
  ),
);
export const keyInfoSchema = envelope(
  z.looseObject({
    plan: z.looseObject({ credit_limit_monthly: num, rate_limit_minute: num }),
  }),
);
