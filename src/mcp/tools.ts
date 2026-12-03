import { z } from 'zod';
import type { App } from '../app.js';
import { CHAINS, getChain } from '../config.js';
import { usd } from '../core/metric.js';
import { liveView, planView, poolView, radarView, regimeView, repeatLpView, withReceipts } from '../views.js';

export interface ToolResult {
  summary: string;
  data: object;
}

export interface ToolDef<S extends z.ZodRawShape = z.ZodRawShape> {
  name: string;
  title: string;
  description: string;
  input: S;
  run: (app: App, args: z.output<z.ZodObject<S>>) => Promise<ToolResult>;
}

const tool = <S extends z.ZodRawShape>(def: ToolDef<S>): ToolDef => def as unknown as ToolDef;

const chain = z.enum(Object.keys(CHAINS) as [string, ...string[]]).default('solana');
const address = z.string().min(32).max(64).describe('Pool address');

function checkAddress(value: string, chainId: string): void {
  if (!getChain(chainId).addressPattern.test(value)) throw new Error('Not a valid pool address for this chain');
}

async function requirePool(app: App, pool: string, chainId: string) {
  checkAddress(pool, chainId);
  const view = await poolView(app, pool, chainId);
  if (!view) throw new Error('CMC does not know this pool');
  return view;
}

export const TOOLS: ToolDef[] = [
  tool({
    name: 'lp_radar_scan',
    title: 'Scan pools',
    description:
      'Rank DEX pools by the cooled-runner heuristics, with frenzy and risk flags. Uses the latest scan; starts one if there is none.',
    input: {
      chain,
      limit: z.number().int().min(1).max(50).default(15),
      classification: z.enum(['COOLED_RUNNER', 'WATCH', 'FRENZY', 'TOO_THIN', 'RISK_BLOCK', 'DATA_SUSPECT']).optional(),
    },
    run: async (app, args) => {
      const dex = getChain(args.chain).defaultDex;
      const scan = app.radar.latest(args.chain, dex) ?? (await app.radar.scan(args.chain, dex));
      const view = radarView(app, scan, 200);
      const rows = view.rows
        .filter((row) => !args.classification || row.verdict.classification === args.classification)
        .slice(0, args.limit);
      const lines = rows.map(
        (row) =>
          `${row.verdict.classification} ${row.pool.name} (${row.pool.address}) score ${row.score?.total ?? 'n/a'}, liquidity ${usd(row.pool.liquidity.value ?? 0)}, turnover ${row.pool.turnover.value?.toFixed(1) ?? '?'}x, repeat LPs ${row.enrichment?.repeat?.present ?? '?'}, net LP flow ${row.enrichment?.flow ? usd(row.enrichment.flow.netUsd) : '?'}`,
      );
      return {
        summary: [`${view.label} Scan finished ${scan.finishedAt}.`, ...lines].join('\n'),
        data: withReceipts(app, { ...view, rows }),
      };
    },
  }),
  tool({
    name: 'lp_pool_report',
    title: 'Pool report',
    description:
      'One pool: classification, each rule check with inputs, score, LP flow, repeat LPs, security and plan.',
    input: { pool: address, chain },
    run: async (app, args) => {
      const view = await requirePool(app, args.pool, args.chain);
      const { verdict, pool, score } = view.row;
      return {
        summary: `${view.label} ${pool.name}: ${verdict.classification}${score ? `, score ${score.total}/100` : ''}. ${verdict.reasons.slice(0, 3).join('. ')}`,
        data: withReceipts(app, view),
      };
    },
  }),
  tool({
    name: 'lp_repeat_lps',
    title: 'Repeat LPs',
    description:
      'Wallets that recently added liquidity in three or more tokens, from CMC liquidity events. Not a skill ranking.',
    input: { chain },
    run: async (app, args) => {
      const dex = getChain(args.chain).defaultDex;
      const scan = app.radar.latest(args.chain, dex) ?? (await app.radar.scan(args.chain, dex));
      const view = repeatLpView(app, scan);
      return {
        summary: `${view.label} ${view.repeatLps.length} repeat LPs. ${view.repeatLps
          .slice(0, 5)
          .map((lp) => `${lp.label}: ${lp.tokenCount} tokens, net ${usd(lp.netUsd)}`)
          .join('; ')}`,
        data: withReceipts(app, view),
      };
    },
  }),
  tool({
    name: 'lp_market_regime',
    title: 'Market regime',
    description: 'RISK_OFF, NEUTRAL or RISK_ON from five CMC market inputs. Affects plan text only.',
    input: { chain },
    run: async (app, args) => {
      const view = regimeView(app, await app.radar.regime(args.chain));
      return {
        summary: `${view.label} ${view.regime} (${view.points}). ${view.inputs.map((input) => `${input.name} ${input.metric.value?.toFixed(1)}`).join(', ')}`,
        data: withReceipts(app, view),
      };
    },
  }),
  tool({
    name: 'lp_plan',
    title: 'LP plan',
    description: 'Informational band, hold window, exits and size note for one pool. Not a recommendation.',
    input: { pool: address, chain },
    run: async (app, args) => {
      const view = planView(app, await requirePool(app, args.pool, args.chain));
      return {
        summary: `${view.label} ${view.plan.headline} ${view.plan.band.shape} ${view.plan.regimeNote} ${view.plan.disclaimer}`,
        data: withReceipts(app, view),
      };
    },
  }),
  tool({
    name: 'lp_watch',
    title: 'Live events and alerts',
    description:
      'Recent LP adds and removes and fired alerts for watched pools, with their source (live, polling or recorded).',
    input: {},
    run: async (app) => {
      const view = liveView(app);
      return {
        summary: `${view.status.mode}: ${view.alerts.length} alerts, ${view.events.length} events. ${view.alerts
          .slice(0, 5)
          .map((alert) => `[${alert.source}] ${alert.type} ${alert.message}`)
          .join('; ')}`,
        data: withReceipts(app, view),
      };
    },
  }),
  tool({
    name: 'lp_receipts',
    title: 'Receipts',
    description:
      'The CMC calls behind the numbers: endpoint, params, status, credits, timestamp, hash. Pass ids, or get the latest.',
    input: {
      ids: z.array(z.string().max(20)).max(100).optional(),
      limit: z.number().int().min(1).max(200).default(20),
    },
    run: async (app, args) => {
      const receipts = args.ids ? app.cmc.receipts.pick(args.ids) : app.cmc.receipts.latest(args.limit);
      return { summary: `${receipts.length} receipts.`, data: { receipts } };
    },
  }),
];
