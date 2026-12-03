import type { App } from './app.js';
import { ENDPOINTS, WS_CHANNELS } from './cmc/endpoints.js';
import type { Receipt } from './cmc/receipts.js';
import { shortAddress } from './core/metric.js';
import { buildPlan, exitPlan } from './core/plan.js';
import { collectReceiptIds, type Scan } from './core/radar.js';
import { REGIME_RULES } from './core/regime.js';
import { RULES, RULES_SOURCE } from './core/rules.js';
import type { Regime, RepeatLp } from './core/types.js';
import { ALERT_RULES } from './live/alerts.js';
import { fetchMeteora, type MeteoraInfo } from './syra/meteoraEnrich.js';

/** Response bodies shared by REST, MCP and the CLI. Derived results only, never raw passthrough. */

export function withReceipts<T extends object>(app: App, body: T): T & { receipts: Receipt[] } {
  return { ...body, receipts: app.cmc.receipts.pick(collectReceiptIds(body)) };
}

export function modeInfo(app: App) {
  const recorded = app.cmc.recorded;
  return {
    mode: recorded ? 'recorded' : app.cmc.keyed ? 'keyed' : 'keyless',
    asOf: new Date(app.cmc.clock()).toISOString(),
    degraded: app.cmc.degraded,
    blocked: app.cmc.blockedEndpoints(),
    label: recorded
      ? 'RECORDED session. Real CMC responses from a past run, not live data.'
      : app.cmc.keyed
        ? 'LIVE with a CMC key.'
        : 'LIVE keyless. Startup features are off.',
  };
}

const repeatView = (lp: RepeatLp) => ({ ...lp, label: shortAddress(lp.wallet) });

export function radarView(app: App, scan: Scan | null, limit: number) {
  if (!scan) return { ...modeInfo(app), ready: false as const, progress: app.radar.progress, rows: [] };
  const counts: Record<string, number> = {};
  for (const row of scan.rows) counts[row.verdict.classification] = (counts[row.verdict.classification] ?? 0) + 1;
  return {
    ...modeInfo(app),
    ready: true as const,
    chain: scan.chain,
    dex: scan.dex,
    startedAt: scan.startedAt,
    finishedAt: scan.finishedAt,
    progress: app.radar.progress,
    counts,
    stats: scan.stats,
    notEnriched: scan.notEnriched,
    scanCredits: scan.credits,
    errors: scan.errors,
    rows: scan.rows.slice(0, limit),
    receiptIds: scan.receiptIds,
  };
}

export async function poolView(app: App, address: string, chain = 'solana') {
  const report = await app.radar.pool(address, chain);
  if (!report) return null;
  const regime = await app.radar.regime(chain).catch(() => null);
  let meteora: MeteoraInfo | { source: 'non-CMC'; error: string } | null = null;
  if (app.config.meteoraEnrich && !app.cmc.recorded && report.row.pool.dex === 'meteora-dlmm') {
    meteora = await fetchMeteora(address, app.cmc.receipts).catch((error: Error) => ({
      source: 'non-CMC' as const,
      error: error.message,
    }));
  }
  const quote = report.row.pool.quote.address;
  return {
    ...modeInfo(app),
    row: report.row,
    plan: buildPlan(report.row, regime),
    exit: exitPlan(report.row),
    regime,
    meteora,
    // Our own hourly closes for the chart, not the raw candle response.
    chart: report.candles.map((candle) => [
      candle.ts,
      candle.open,
      candle.high,
      candle.low,
      candle.close,
      candle.volume,
    ]),
    chartReceiptIds: report.row.enrichment?.hourlyVol.receiptIds ?? [],
    events: report.events.filter((event) => event.quote === quote).slice(0, 60),
    repeatWallets: report.row.enrichment?.repeat?.wallets ?? [],
    watched: app.watchlist.has(address),
    receiptIds: report.row.enrichment?.hourlyVol.receiptIds ?? [],
  };
}

export function repeatLpView(app: App, scan: Scan | null) {
  return {
    ...modeInfo(app),
    ready: scan !== null,
    definition: `Wallets that added liquidity in at least ${RULES.repeatLp.minTokens} different tokens within ${RULES.repeatLp.windowHours}h, among the tokens enriched in the latest scan and the event history that plan returns. Activity, not skill.`,
    repeatLps: scan?.repeatLps.map(repeatView) ?? [],
  };
}

export function regimeView(app: App, regime: Regime) {
  return { ...modeInfo(app), ...regime, rules: REGIME_RULES };
}

export function methodView() {
  return {
    source: RULES_SOURCE,
    rules: RULES,
    order: ['DATA_SUSPECT', 'RISK_BLOCK', 'FRENZY', 'TOO_THIN', 'COOLED_RUNNER', 'WATCH'],
    alerts: ALERT_RULES,
    regime: REGIME_RULES,
    endpoints: Object.values(ENDPOINTS),
    websocket: WS_CHANNELS,
    limits: [
      'CMC has no DLMM fee tier or bin step, so turnover (24h volume / liquidity) stands in for fee/TVL.',
      'Every onchain@pool_metric frame in our transcript had zero USD volume, so the volume heat alert stays silent until CMC fills it.',
      'CMC liquidity events carry no pool address. LP flow is per token, quote and DEX, and is compared with all sibling pools.',
      'DLMM pool candles came back empty, keyless and with a Startup key, so volatility and drawdown fall back to token candles.',
      'Keyless and Basic keys reject time windows, so LP history covers the latest pages only. Coverage hours are shown.',
      'A repeat LP counts as present when their latest seen event is an add. We see flows, not balances.',
      'No LLM is in the decision path. The app never places trades and never signs transactions.',
    ],
  };
}

export function usageView(app: App) {
  return { ...modeInfo(app), usage: app.cmc.budget.usage(), live: app.live.status() };
}

export function evidenceView(app: App) {
  return { ...usageView(app), receipts: app.cmc.receipts.latest(200) };
}

export function planView(app: App, view: NonNullable<Awaited<ReturnType<typeof poolView>>>) {
  return { ...modeInfo(app), classification: view.row.verdict.classification, plan: view.plan, exit: view.exit };
}

export function liveView(app: App) {
  return {
    ...modeInfo(app),
    status: app.live.status(),
    alerts: app.live.alerts.slice(0, 50),
    events: app.live.events.slice(0, 100),
  };
}
