/**
 * Saves one finished scan from a running Tidewatch server, with full receipts, under
 * docs/evidence/snapshot-<scan finish time>/. Makes no CMC calls of its own.
 *
 *   pnpm snapshot                      # https://radar.syraa.fun
 *   pnpm snapshot http://localhost:8787
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const base = (process.argv[2] ?? 'https://radar.syraa.fun').replace(/\/$/, '');
const KEPT = ['DATA_SUSPECT', 'RISK_BLOCK', 'FRENZY', 'TOO_THIN'] as const;

interface Row {
  pool: { address: string; name: string; liquidity: { value: number | null } };
  enrichment: unknown;
  verdict: { classification: string; reasons: string[] };
  score: { total: number } | null;
}
interface Radar {
  ready: boolean;
  mode: string;
  label: string;
  finishedAt: string;
  counts: Record<string, number>;
  stats: { fetched: number };
  errors: string[];
  notes?: string[];
  rows: Row[];
  receipts: { id: string }[];
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${base}${path}`);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return (await response.json()) as T;
}

const usd = (value: number | null) => (value === null ? 'unknown' : `$${Math.round(value).toLocaleString('en-US')}`);

const radar = await get<Radar>('/api/radar?limit=300');
if (!radar.ready) throw new Error('No finished scan yet. Try again in a minute.');
const version = await get<{ short: string | null }>('/api/version').catch(() => ({ short: null }));

const checked = radar.rows.filter((row) => row.enrichment);
const keptOut = KEPT.reduce((sum, name) => sum + (radar.counts[name] ?? 0), 0);
const keptChecked = checked.filter((row) => (KEPT as readonly string[]).includes(row.verdict.classification));
const cooled = radar.rows.filter((row) => row.verdict.classification === 'COOLED_RUNNER');
const watch = radar.rows.filter((row) => row.verdict.classification === 'WATCH');
const biggestKept = [...keptChecked]
  .sort((a, b) => (b.pool.liquidity.value ?? 0) - (a.pool.liquidity.value ?? 0))
  .slice(0, 5);

const dir = join('docs/evidence', `snapshot-${radar.finishedAt.replace(/[:.]/g, '-').slice(0, 19)}Z`);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'radar.json'), JSON.stringify(radar, null, 1));

const line = (row: Row) =>
  `| [${row.pool.name}](${base}/#/pool/${row.pool.address}) | ${row.verdict.classification} | ${usd(row.pool.liquidity.value)} | ${row.verdict.reasons[0] ?? ''} |`;

const summary = `# Scan snapshot, ${radar.finishedAt.slice(0, 16).replace('T', ' ')} UTC

Saved by \`scripts/snapshot.ts\` from ${base} (build ${version.short ?? 'unknown'}). Mode: ${radar.mode}. ${radar.label}
Every row and receipt is in [radar.json](radar.json) (${radar.receipts.length} receipts). Do not edit by hand.

## What it found

- Read **${radar.stats.fetched}** Meteora DLMM pools listed by CoinMarketCap and kept **${keptOut}** out of the ranking: ${KEPT.map((name) => `${radar.counts[name] ?? 0} ${name}`).join(', ')}.
- Checked **${checked.length}** in depth. ${keptChecked.length} of those were kept out, **${cooled.length}** passed every cooled-runner rule and ${watch.length} are WATCH.
${radar.errors.length ? `- Errors in this scan: ${radar.errors.join('; ')}.\n` : ''}${radar.notes?.length ? `- Notes: ${radar.notes.join('; ')}.\n` : ''}
## Largest pools kept out after the in-depth check

| Pool | Class | Liquidity | First reason |
|---|---|---|---|
${biggestKept.map(line).join('\n')}

## Passed every cooled-runner rule

${cooled.length ? `| Pool | Class | Liquidity | Why |\n|---|---|---|---|\n${cooled.map(line).join('\n')}` : 'None in this scan.'}
`;
writeFileSync(join(dir, 'SUMMARY.md'), summary);
console.log(`Saved ${dir}`);
console.log(summary);
