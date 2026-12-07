import { readFileSync } from 'node:fs';
import type { App } from './app.js';
import { CONTEXT_ONLY, ENDPOINTS, WS_CHANNELS } from './cmc/endpoints.js';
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
    retired: app.cmc.retired,
    blocked: app.cmc.blockedEndpoints().filter((item) => !CONTEXT_ONLY.has(item.endpoint)),
    planLimits: app.cmc
      .blockedEndpoints()
      .filter((item) => CONTEXT_ONLY.has(item.endpoint))
      .map((item) => ({ ...item, note: 'Context tag only. It never changes a class.' })),
    label: recorded
      ? 'RECORDED session. Real CMC responses from a past run, not live data.'
      : app.cmc.keyed
        ? 'LIVE with a CMC key.'
        : app.cmc.retired
          ? 'LIVE on the CMC keyless API. The hackathon key went back to Basic, so the WebSocket and Startup-only lists are off and fewer pools are checked in depth.'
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
    notes: scan.notes,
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
      "CMC's meme-coin list returns HTTP 403 on our plan, so the meme context tag is missing. It never changes a class; it shows under each scan's notes, not its errors.",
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

const BOOTED_AT = new Date().toISOString();

/** Which build is live. Render sets RENDER_GIT_COMMIT; local runs have none. */
export function versionView() {
  const commit = process.env.RENDER_GIT_COMMIT ?? process.env.GIT_COMMIT ?? null;
  return { commit, short: commit ? commit.slice(0, 7) : null, bootedAt: BOOTED_AT };
}

interface FindingsFile {
  at: string;
  mode: string;
  tried: number;
  finding1: string;
  finding2: string;
  classes: { cls: string; samples: number; tokens: number; maxDrawdown: number | null }[];
}

let findingsCache: ReturnType<typeof readFindings> | undefined;

function readFindings() {
  try {
    // src/views.ts and dist/views.js both sit one level under the project root.
    const file = JSON.parse(readFileSync(new URL('../docs/findings.json', import.meta.url), 'utf8')) as FindingsFile;
    return {
      source: 'docs/findings.json, written by scripts/replay.ts',
      at: file.at,
      mode: file.mode,
      tried: file.tried,
      status: file.finding1.startsWith('Inconclusive') ? ('INCONCLUSIVE' as const) : ('SEE_FINDING' as const),
      finding1: file.finding1,
      finding2: file.finding2,
      classes: file.classes.map(({ cls, samples, tokens, maxDrawdown }) => ({ cls, samples, tokens, maxDrawdown })),
    };
  } catch {
    return null;
  }
}

/** The saved replay result for the cooled-runner thesis, unchanged from the file. */
export function findingsView() {
  findingsCache ??= readFindings();
  return findingsCache;
}
