import { createApp } from './app.js';
import { shortAddress, usd } from './core/metric.js';
import { getChain } from './config.js';
import { poolView } from './views.js';

const USAGE = `Usage: npx tsx src/cli.ts <command>
  scan                Rank pools
  pool <address>      Report on one pool
  watch <address...>  Follow LP events and alerts for pools (Ctrl+C to stop)
  evidence            Show receipts from a short session`;

const [command, ...args] = process.argv.slice(2);
const app = createApp();
const mode = () => (app.cmc.recorded ? 'RECORDED' : app.cmc.keyed ? 'LIVE keyed' : 'LIVE keyless');
const fixed = (value: number | null | undefined, unit = '') => (value == null ? '?' : `${value.toFixed(1)}${unit}`);

async function withProgress<T>(job: Promise<T>): Promise<T> {
  const timer = setInterval(() => {
    const p = app.radar.progress;
    if (p.running) process.stderr.write(`\r${p.step} ${p.total ? `${p.done}/${p.total}` : ''}      `);
  }, 500);
  try {
    return await job;
  } finally {
    clearInterval(timer);
    process.stderr.write('\r');
  }
}

async function main(): Promise<void> {
  switch (command) {
    case 'scan': {
      const scan = await withProgress(app.radar.scan());
      console.log(
        `${mode()}  ${scan.finishedAt}  calls ${scan.credits.calls}, credits reported ${scan.credits.reported}`,
      );
      console.table(
        scan.rows
          .filter((row) => row.enrichment)
          .map((row) => ({
            class: row.verdict.classification,
            score: row.score?.total ?? '',
            pool: row.pool.name,
            address: shortAddress(row.pool.address),
            liquidity: usd(row.pool.liquidity.value ?? 0),
            turnover: fixed(row.pool.turnover.value, 'x'),
            ageH: fixed(row.enrichment?.ageHours.value),
            vol: fixed(row.enrichment?.hourlyVol.value, '%'),
            drawdown: fixed(row.enrichment?.drawdown.value, '%'),
            net: row.enrichment?.flow ? usd(row.enrichment.flow.netUsd) : '?',
            coverH: fixed(row.enrichment?.flow?.coverageHours),
            repeat: row.enrichment?.repeat?.present ?? '?',
          })),
      );
      console.log(
        `Suspect rows hidden here: ${scan.rows.filter((row) => row.pool.suspect).length}. Repeat LPs: ${scan.repeatLps.length}.`,
      );
      if (scan.errors.length) console.log(`Notes: ${scan.errors.join('; ')}`);
      break;
    }
    case 'pool': {
      const address = args[0];
      if (!address || !getChain('solana').addressPattern.test(address)) throw new Error('Pass a pool address');
      const view = await poolView(app, address);
      if (!view) throw new Error('CMC does not know this pool');
      console.log(
        `${mode()}  ${view.row.pool.name}: ${view.row.verdict.classification} ${view.row.score ? `${view.row.score.total}/100` : ''}`,
      );
      for (const check of view.row.verdict.checks) {
        const mark = check.passed === null ? '?' : check.passed ? 'ok' : 'NO';
        console.log(`  [${mark}] ${check.rule}: ${check.detail} (${check.receiptIds.join(', ') || 'no receipt'})`);
      }
      console.log(`${view.plan.headline}\n${view.plan.band.shape}\n${view.plan.regimeNote}\n${view.plan.disclaimer}`);
      break;
    }
    case 'watch': {
      if (args.length === 0) throw new Error('Pass one or more pool addresses');
      for (const address of args) {
        const report = await app.radar.pool(address);
        if (!report) throw new Error(`CMC does not know ${address}`);
        const { pool } = report.row;
        app.watchlist.put({
          pool: pool.address,
          chain: 'solana',
          token: pool.target.address,
          quote: pool.quote.address,
          symbol: pool.name,
          addedAt: new Date().toISOString(),
        });
      }
      app.hub.subscribe((message) => {
        if (message.event === 'lp' || message.event === 'alert')
          console.log(message.event, JSON.stringify(message.data));
      });
      app.live.start();
      app.live.refresh();
      console.log(app.live.status().note);
      await new Promise(() => setInterval(() => undefined, 60_000));
      break;
    }
    case 'evidence': {
      await app.radar.regime();
      for (const receipt of app.cmc.receipts.latest(50)) {
        console.log(
          `${receipt.id} ${receipt.fetchedAt} ${receipt.method} ${receipt.endpoint} HTTP ${receipt.httpStatus} credits ${receipt.cmcStatus?.credit_count ?? '-'} ${receipt.cache} sha256 ${receipt.sha256.slice(0, 12)}`,
        );
      }
      break;
    }
    default:
      console.log(USAGE);
  }
}

try {
  await main();
  app.cmc.budget.save();
  process.exit(0);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
