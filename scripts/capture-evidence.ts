/** Runs a real session and saves every request and response under docs/evidence/<UTC timestamp>/. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { CmcError, type RawCapture } from '../src/cmc/client.js';
import { ENDPOINTS, getBatchPrices, getPairQuote, getPlatforms, getToken } from '../src/cmc/endpoints.js';
import { redact } from '../src/cmc/receipts.js';
import { KEYED_BASE, KEYLESS_BASE } from '../src/cmc/keyless.js';
import type { RecordingEntry, RecordingManifest } from '../src/cmc/transport.js';
import { CmcStream } from '../src/cmc/ws.js';
import { loadConfig, getChain } from '../src/config.js';
import { radarView, withReceipts } from '../src/views.js';

const config = loadConfig();
if (config.mode === 'recorded') throw new Error('Evidence needs live calls. Unset CMC_MODE.');
// Enough pools to be useful, few enough for the keyless rate pool.
config.shortlist = Number(process.env.RADAR_SHORTLIST) || (config.mode === 'keyed' ? 40 : 24);

const started = new Date();
const dir = join('docs/evidence', started.toISOString().replace(/[:.]/g, '-').slice(0, 19) + 'Z');
mkdirSync(join(dir, 'calls'), { recursive: true });

const app = createApp(config);
const { cmc } = app;
const chain = getChain('solana');
const entries = new Map<string, RecordingEntry>();
const log: {
  n: number;
  endpoint: string;
  method: string;
  status: number;
  code: string;
  credits: number;
  at: string;
  file: string;
  note: string;
}[] = [];
let n = 0;
let note = '';

cmc.onRaw = (capture: RawCapture) => {
  const { request, receipt, text, httpStatus, key } = capture;
  if (httpStatus === 429) return; // retried by the client; the count is in the receipts
  n += 1;
  const name = `${String(n).padStart(3, '0')}-${request.path.replace(/^\/+/, '').replace(/[^a-z0-9]+/gi, '-')}.json`;
  const base = receipt.mode === 'keyed' ? KEYED_BASE : KEYLESS_BASE;
  const meta = {
    request: {
      method: request.method,
      url: `${base}${request.path}`,
      params: request.params,
      ...(request.body === undefined ? {} : { body: request.body }),
      headers: receipt.mode === 'keyed' ? { 'X-CMC_PRO_API_KEY': '[REDACTED]' } : {},
    },
    httpStatus,
    fetchedAt: receipt.fetchedAt,
    latencyMs: receipt.latencyMs,
    sha256: receipt.sha256,
  };
  const body = redact(text, [config.apiKey]);
  const head = JSON.stringify(meta);
  // The response text is pasted verbatim, so its digits and hash stay exact.
  writeFileSync(
    join(dir, 'calls', name),
    `${head.slice(0, -1)},"response":${body.trim().startsWith('{') ? body : JSON.stringify(body)}}`,
  );
  if (!note) {
    entries.set(key, {
      key,
      file: `calls/${name}`,
      httpStatus,
      fetchedAt: receipt.fetchedAt,
      latencyMs: receipt.latencyMs,
      sha256: receipt.sha256,
      mode: receipt.mode === 'keyed' ? 'keyed' : 'keyless',
    });
  }
  log.push({
    n,
    endpoint: request.path,
    method: request.method,
    status: httpStatus,
    code: receipt.cmcStatus?.error_code ?? '-',
    credits: receipt.cmcStatus?.credit_count ?? 0,
    at: receipt.fetchedAt,
    file: `calls/${name}`,
    note,
  });
};

async function attempt(label: string, job: () => Promise<unknown>): Promise<void> {
  try {
    await job();
    console.log(`ok   ${label}`);
  } catch (error) {
    console.log(`fail ${label}: ${error instanceof CmcError ? `${error.kind} ` : ''}${(error as Error).message}`);
  }
}

await attempt('platform list', () => getPlatforms(cmc));
await attempt('scan', () => app.radar.scan());
await attempt('regime', () => app.radar.regime());
const scan = app.radar.latest('solana', 'meteora-dlmm');
const top = scan?.rows.find((row) => row.enrichment);
if (top) {
  await attempt('pair quote', () => getPairQuote(cmc, chain, top.pool.address));
  await attempt('token detail', () => getToken(cmc, chain, top.pool.target.address));
  if (cmc.keyed) await attempt('batch price', () => getBatchPrices(cmc, chain, [top.pool.target.address]));
}

// Repro calls for docs/API_FEEDBACK.md. They are evidence, not part of the offline recording.
if (top) {
  const any = z.unknown();
  const token = top.pool.target.address;
  const now = Date.now();
  const probes: [string, () => Promise<unknown>][] = [
    [
      'holders/count with address instead of tokenAddress',
      () => cmc.call(ENDPOINTS.holders, { params: { platform: 'solana', address: token }, schema: any }),
    ],
    [
      'liquidity-change with startTime and endTime',
      () =>
        cmc.call(ENDPOINTS.liquidityChanges, {
          params: {
            platform: 'solana',
            address: token,
            startTime: now - 86_400_000,
            endTime: now,
            limit: 20,
            sortBy: 'ts',
            sortType: 'desc',
            probe: 1,
          },
          schema: any,
        }),
    ],
    [
      'candles for a DLMM pool address, no window',
      () =>
        cmc.call(ENDPOINTS.candles, {
          params: { platform: 'solana', address: top.pool.address, interval: '1h', unit: 'usd', limit: 30 },
          schema: any,
        }),
    ],
    [
      'candles with from and to',
      () =>
        cmc.call(ENDPOINTS.candles, {
          params: {
            platform: 'solana',
            address: token,
            interval: '1h',
            unit: 'usd',
            limit: 30,
            from: now - 86_400_000,
            to: now,
            probe: 1,
          },
          schema: any,
        }),
    ],
    [
      'candles with no window on an Ethereum pool',
      () =>
        cmc.call(ENDPOINTS.candles, {
          params: {
            platform: 'ethereum',
            address: '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640',
            interval: '1h',
            limit: 10,
          },
          schema: any,
        }),
    ],
    [
      'spot pairs with aux=pool_created',
      () =>
        cmc.call(ENDPOINTS.spotPairs, {
          params: {
            network_slug: 'solana',
            dex_slug: 'meteora-dlmm',
            limit: 5,
            aux: 'pool_created,num_transactions_24h',
          },
          schema: any,
        }),
    ],
    [
      'token/pools with size=100',
      () =>
        cmc.call(ENDPOINTS.tokenPools, {
          params: { platform: 'solana', address: 'So11111111111111111111111111111111111111112', size: 100 },
          schema: any,
        }),
    ],
  ];
  for (const [label, job] of probes) {
    note = `probe: ${label}`;
    await attempt(note, job);
  }
  note = '';
}

// WebSocket transcript: the first 200 frames, at most 5 minutes. Startup only.
let wsNote = 'Not captured: no CMC key was set.';
if (config.apiKey && cmc.keyed && scan) {
  const lines: string[] = [];
  const stream = new CmcStream({
    apiKey: config.apiKey,
    budget: cmc.budget,
    receipts: cmc.receipts,
    onFrame: (text) => {
      if (lines.length >= 200) return;
      let frame: unknown = text;
      try {
        frame = JSON.parse(text);
      } catch {
        // Keep the raw text.
      }
      lines.push(JSON.stringify({ receivedAt: new Date().toISOString(), frame }));
    },
  });
  let fatal: string | null = null;
  stream.on('fatal', (message: string) => {
    fatal = message;
  });
  for (const row of scan.rows.filter((item) => item.enrichment).slice(0, 20)) {
    stream.subscribe({
      channel: 'onchain@liquidity_event',
      params: { platform_id: chain.platformId, address: row.pool.target.address },
    });
    stream.subscribe({
      channel: 'onchain@pool_metric',
      params: { platform_id: chain.platformId, pool_address: row.pool.address },
    });
  }
  stream.start();
  const deadline = Date.now() + 5 * 60_000;
  while (Date.now() < deadline && lines.length < 200 && !fatal)
    await new Promise((resolve) => setTimeout(resolve, 500));
  stream.stop();
  const wsFrames = lines.length;
  wsNote = fatal ? `Stopped by CMC: ${fatal}` : `${wsFrames} frames, server sub_count ${stream.subCount}.`;
  if (lines.length) writeFileSync(join(dir, 'ws-transcript.jsonl'), `${lines.join('\n')}\n`);
}

const finished = new Date();
const manifest: RecordingManifest = {
  recordedAt: scan?.finishedAt ?? finished.toISOString(),
  mode: cmc.keyed ? 'keyed' : 'keyless',
  shortlist: config.shortlist,
  entries: [...entries.values()],
};
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1));
writeFileSync(join(dir, 'radar.json'), JSON.stringify(withReceipts(app, radarView(app, scan, 300)), null, 1));

const usage = cmc.budget.usage();
const perEndpoint = new Map<string, { calls: number; ok: number; credits: number }>();
for (const row of log) {
  const entry = perEndpoint.get(`${row.method} ${row.endpoint}`) ?? { calls: 0, ok: 0, credits: 0 };
  entry.calls += 1;
  if (row.status === 200) entry.ok += 1;
  entry.credits += row.credits;
  perEndpoint.set(`${row.method} ${row.endpoint}`, entry);
}
const summary = [
  `# CMC evidence run, ${started.toISOString()}`,
  '',
  `- Mode: ${manifest.mode}. Finished ${finished.toISOString()}.`,
  `- Calls saved: ${log.length}. credit_count total: ${log.reduce((sum, row) => sum + row.credits, 0)}${manifest.mode === 'keyless' ? ' (reported by CMC on keyless calls, not billed)' : ''}.`,
  `- One scan: ${scan?.credits.calls ?? 0} calls, credit_count ${scan?.credits.reported ?? 0}, ${config.shortlist} pools enriched at most.`,
  `- WebSocket: ${wsNote}`,
  `- Retried 429 answers are not saved. Credit counter today: ${usage.total.toFixed(1)} billed, ${usage.keylessReported} reported keyless.`,
  ...(scan
    ? [
        `- Universe: ${scan.stats.fetched} pools; ${scan.stats.zeroLiquidity} with zero liquidity; ${scan.stats.turnoverAbove200} above 200x volume/liquidity; ${scan.stats.belowLiquidityMin} below the liquidity_min that was sent; created_at null on ${scan.stats.createdAtNull}.`,
      ]
    : []),
  '',
  '## Per endpoint',
  '',
  '| Endpoint | Calls | HTTP 200 | credit_count |',
  '|---|---|---|---|',
  ...[...perEndpoint].map(([name, row]) => `| \`${name}\` | ${row.calls} | ${row.ok} | ${row.credits} |`),
  '',
  '## Every call',
  '',
  '| # | Method | Endpoint | HTTP | error_code | credit_count | Fetched (UTC) | File | Note |',
  '|---|---|---|---|---|---|---|---|---|',
  ...log.map(
    (row) =>
      `| ${row.n} | ${row.method} | \`${row.endpoint}\` | ${row.status} | ${row.code} | ${row.credits} | ${row.at} | [file](${row.file}) | ${row.note} |`,
  ),
  '',
].join('\n');
writeFileSync(join(dir, 'SUMMARY.md'), summary);
cmc.budget.save();
console.log(`Saved ${dir}`);
process.exit(0);
