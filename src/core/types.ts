import type { Receipt } from '../cmc/receipts.js';

/** DERIVED = computed by us from the receipts; the rest describe how the raw value was obtained. */
export type Label = 'LIVE' | 'CACHED' | 'RECORDED' | 'DERIVED';

export interface Metric {
  value: number | null;
  unit: 'usd' | 'pct' | 'x' | 'hours' | 'count' | 'index';
  label: Label;
  receiptIds: string[];
  note?: string;
}

export type PoolKind = 'RUNNER' | 'QUOTE_ONLY' | 'NO_QUOTE';

export interface Asset {
  address: string;
  symbol: string;
  name: string;
}

export interface UniversePool {
  address: string;
  name: string;
  chain: string;
  dex: string;
  kind: PoolKind;
  /** The asset an LP takes price risk on. */
  target: Asset;
  quote: Asset;
  /** False when CMC lists the pair as quote/target, so its price fields describe the quote. */
  targetIsBase: boolean;
  priceUsd: Metric;
  change24h: Metric;
  liquidity: Metric;
  volume24h: Metric;
  turnover: Metric;
  suspect: string | null;
  receiptIds: string[];
}

export interface UniverseStats {
  fetched: number;
  zeroLiquidity: number;
  turnoverAbove200: number;
  belowLiquidityMin: number;
  createdAtNull: number;
  quoteOnly: number;
  noQuote: number;
}

export interface LpEvent {
  id: string;
  ts: number;
  type: 'add' | 'remove' | 'migrate';
  token: string;
  quote: string;
  usd: number;
  maker: string;
  tx: string;
  receiptId: string;
}

export interface LpFlow {
  adds: number;
  removes: number;
  addUsd: number;
  removeUsd: number;
  netUsd: number;
  makers: number;
  largestRemoveUsd: number;
  largestRemovePct: number | null;
  /** 24h removes minus adds, as a % of liquidity. Negative means net inflow. */
  netOutflowPct: number | null;
  /** Hours of history behind these numbers (24 means the full window). */
  coverageHours: number;
  complete: boolean;
  /** Pools of the same token, quote and DEX that share these events. CMC rows carry no pool address. */
  sharedPools: number;
  receiptIds: string[];
}

export interface RepeatLpPresence {
  present: number;
  netUsd24h: number;
  wallets: string[];
  receiptIds: string[];
}

export interface RepeatLp {
  wallet: string;
  tokens: { address: string; symbol: string; addUsd: number; removeUsd: number; lastTs: number }[];
  tokenCount: number;
  adds: number;
  removes: number;
  netUsd: number;
  receiptIds: string[];
}

export interface SecuritySummary {
  level: string | null;
  safeLike: boolean | null;
  highRisk: string[];
  otherHits: string[];
  receiptIds: string[];
}

export interface Enrichment {
  ageHours: Metric;
  hourlyVol: Metric;
  drawdown: Metric;
  change24h: Metric;
  holders: Metric;
  holderTrend: Metric;
  flow: LpFlow | null;
  repeat: RepeatLpPresence | null;
  security: SecuritySummary;
  tags: string[];
  tagReceiptIds: string[];
  candleSource: 'pool' | 'token' | null;
  errors: { step: string; message: string }[];
}

export type Classification = 'COOLED_RUNNER' | 'WATCH' | 'FRENZY' | 'TOO_THIN' | 'RISK_BLOCK' | 'DATA_SUSPECT';

export interface RuleCheck {
  rule: string;
  passed: boolean | null;
  detail: string;
  receiptIds: string[];
}

export interface Verdict {
  classification: Classification;
  reasons: string[];
  missing: string[];
  checks: RuleCheck[];
}

export interface ScorePart {
  name: string;
  points: number;
  max: number;
  detail: string;
}

export interface Score {
  total: number;
  max: number;
  parts: ScorePart[];
}

export interface RadarRow {
  pool: UniversePool;
  enrichment: Enrichment | null;
  verdict: Verdict;
  score: Score | null;
}

export type RegimeName = 'RISK_OFF' | 'NEUTRAL' | 'RISK_ON' | 'UNKNOWN';

export interface Regime {
  regime: RegimeName;
  points: number;
  inputs: { name: string; metric: Metric; vote: -1 | 0 | 1; detail: string }[];
  errors: string[];
}

export interface WithReceipts<T> {
  data: T;
  receipts: Receipt[];
}
