import { useState } from 'react';
import { PoolField } from '../PoolField';
import { useApi, type MethodData, type RadarData, type ReadyRadar, type RegimeData, type RepeatData } from '../api';
import { ClassTag, className, M, Notice, Num, Panel, Table, ago, registerReceipts, short, usd } from '../ui';

const FILTERS = ['ALL', 'COOLED_RUNNER', 'WATCH', 'TOO_THIN', 'FRENZY', 'RISK_BLOCK', 'DATA_SUSPECT'] as const;
const DIM = new Set(['FRENZY', 'RISK_BLOCK', 'DATA_SUSPECT', 'TOO_THIN']);

export function Radar() {
  const { data, error } = useApi<RadarData>('/api/radar?limit=300&receipts=compact', 5_000);
  const { data: regime } = useApi<RegimeData>('/api/regime?receipts=compact', 120_000);
  const { data: repeat } = useApi<RepeatData>('/api/repeat-lps?receipts=compact', 30_000);
  const { data: method } = useApi<MethodData>('/api/method');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL');
  registerReceipts(data?.receipts);
  registerReceipts(regime?.receipts);
  registerReceipts(repeat?.receipts);

  if (error && !data) return <Notice tone="bad">Could not load the radar: {error}</Notice>;
  if (!data) return <Notice>Loading the radar…</Notice>;

  const p = data.progress;
  const progress = p.running ? `${p.step}${p.total && !data.ready ? `, ${p.done} of ${p.total} tokens` : ''}` : null;
  if (!data.ready) {
    return (
      <Notice tone={p.error ? 'bad' : 'soft'}>
        <p className="text-ink">{p.error ? `The scan failed: ${p.error}` : 'The first scan is running.'}</p>
        <p>{progress ?? 'Starting'}. Keyless calls share an IP rate pool, so a keyless scan takes a few minutes.</p>
      </Notice>
    );
  }

  // Suspect rows are noise by default; their filter shows them.
  const rows = data.rows.filter((row) =>
    filter === 'ALL' ? row.verdict.classification !== 'DATA_SUSPECT' : row.verdict.classification === filter,
  );
  return (
    <div className="grid gap-6">
      <section className="dither -mx-5 -mt-8 px-5 pt-10 pb-8 sm:rounded-b-3xl">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <p className="note mb-4 flex items-center gap-2">
              {data.mode !== 'recorded' && <span className="live-dot" aria-hidden="true" />}
              // {data.mode === 'recorded' ? 'recorded session' : 'live telemetry'}
            </p>
            <h1 className="display text-4xl sm:text-5xl">
              Pools that ran,
              <br />
              then <em>cooled.</em>
            </h1>
            <p className="mt-4 max-w-[52ch] text-[15px] text-soft">
              Meteora DLMM pools that still trade after the hype rank first. Frenzies and risky tokens are dimmed.
              Select any number to see the CoinMarketCap call behind it.
            </p>
            <p className="note mt-5">
              //{' '}
              {progress ??
                (data.mode === 'recorded'
                  ? `recorded ${data.finishedAt.slice(0, 16).replace('T', ' ')} UTC`
                  : `scanned ${ago(data.finishedAt)}`)}
              : {data.stats.fetched} pools read, {data.rows.filter((row) => row.enrichment).length} checked,{' '}
              {data.notEnriched} past the shortlist limit
            </p>
            <a
              href="#/judge"
              className="mt-5 inline-flex rounded-full border border-line px-4 py-2 text-[13px] text-soft hover:border-faint hover:text-ink"
            >
              Judging? The 60-second tour
            </a>
          </div>
          {method && (
            <PoolField
              rows={data.rows}
              band={{
                x: [method.rules.cooled.minDrawdownPct, method.rules.cooled.maxDrawdownPct],
                y: [method.rules.cooled.minTurnover, method.rules.cooled.maxTurnover],
              }}
            />
          )}
        </div>
      </section>

      {regime && (
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-panel sm:grid-cols-3 lg:grid-cols-6">
          <div className="px-5 py-4">
            <dt className="note">market regime</dt>
            <dd
              className={`mt-1 text-lg font-medium capitalize ${regime.regime === 'RISK_OFF' ? 'text-bad' : regime.regime === 'RISK_ON' ? 'text-good' : ''}`}
            >
              {regime.regime.replace('_', ' ').toLowerCase()}
            </dd>
          </div>
          {regime.inputs.map((input) => (
            <div key={input.name} className="px-5 py-4">
              <dt className="note">{input.name.toLowerCase()}</dt>
              <dd className="mt-1">
                <M title={input.name} metric={input.metric} className="!text-lg text-ink" />
              </dd>
            </div>
          ))}
        </dl>
      )}

      <Kept data={data} rules={method?.rules} onPick={setFilter} />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by class">
        {FILTERS.map((value) => (
          <button
            key={value}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-full border px-4 py-2 text-[13px] ${filter === value ? 'border-ink bg-ink text-bg' : 'border-line text-soft hover:border-faint hover:text-ink'}`}
          >
            {value === 'ALL' ? 'All' : className(value)}{' '}
            <span className="num text-[12px] opacity-70">
              {value === 'ALL' ? data.rows.length - (data.counts.DATA_SUSPECT ?? 0) : (data.counts[value] ?? 0)}
            </span>
          </button>
        ))}
      </div>

      <p className="note -mb-3">
        // sorted by class first. the score ranks pools inside one class, so a watch pool can score higher than the
        cooled runner above it.
      </p>
      <Panel pad={false}>
        {rows.length === 0 ? (
          <p className="px-5 py-6 text-soft">
            No pools in this class right now.
            {filter === 'COOLED_RUNNER' &&
              ' The rules are strict, and most scans find few or none. Look at Watch for the closest ones.'}
          </p>
        ) : (
          <Table
            head={[
              'Pool',
              'Class',
              'Score in class',
              'Liquidity',
              'Turnover',
              'Age',
              'Hourly vol',
              'Below high',
              '24h',
              'LP net flow',
              'Repeat LPs',
              'Security',
            ]}
          >
            {rows.map((row) => {
              const { pool, enrichment: e, verdict, score } = row;
              return (
                <tr
                  key={pool.address}
                  className={`border-b border-line/60 last:border-0 hover:bg-raised ${DIM.has(verdict.classification) ? 'opacity-55 hover:opacity-100 focus-within:opacity-100' : ''}`}
                >
                  <td className="whitespace-nowrap">
                    <a href={`#/pool/${pool.address}`} className="font-medium hover:text-accent">
                      {pool.name}
                    </a>
                    <div className="num text-[12px] text-faint">{short(pool.address)}</div>
                  </td>
                  <td title={verdict.reasons.join('\n')}>
                    <ClassTag value={verdict.classification} />
                  </td>
                  <td>
                    {score ? (
                      <>
                        <Num
                          title="Score, 0 to 100"
                          text={score.total.toFixed(1)}
                          ids={[...pool.receiptIds, ...(e?.hourlyVol.receiptIds ?? []), ...(e?.flow?.receiptIds ?? [])]}
                          label="DERIVED"
                        />
                        <div className="mt-1 h-1 w-14 bg-raised" aria-hidden="true">
                          <div
                            className={
                              verdict.classification === 'COOLED_RUNNER' ? 'h-full bg-accent' : 'h-full bg-faint'
                            }
                            style={{ width: `${score.total}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <span className="text-faint">none</span>
                    )}
                  </td>
                  <td>
                    <M title="Liquidity" metric={pool.liquidity} />
                  </td>
                  <td>
                    <M title="Turnover" metric={pool.turnover} />
                  </td>
                  <td>
                    <M title="Pool age" metric={e?.ageHours} />
                  </td>
                  <td>
                    <M title="Hourly volatility, 48h" metric={e?.hourlyVol} />
                  </td>
                  <td>
                    <M title="Below 14-day high" metric={e?.drawdown} />
                  </td>
                  <td>
                    <M
                      title="24h price change"
                      metric={pool.change24h.value === null ? e?.change24h : pool.change24h}
                    />
                  </td>
                  <td>
                    {e?.flow ? (
                      <>
                        <Num
                          title="LP net flow (adds minus removes)"
                          text={usd(e.flow.netUsd)}
                          ids={e.flow.receiptIds}
                          label="DERIVED"
                        />
                        <div className="text-[12px] text-faint">
                          {e.flow.complete ? '24h' : `last ${e.flow.coverageHours.toFixed(1)}h`}
                        </div>
                      </>
                    ) : (
                      <span className="text-faint">n/a</span>
                    )}
                  </td>
                  <td>
                    {e?.repeat ? (
                      <Num
                        title="Repeat LPs present"
                        text={String(e.repeat.present)}
                        ids={e.flow?.receiptIds ?? []}
                        label="DERIVED"
                      />
                    ) : (
                      <span className="text-faint">n/a</span>
                    )}
                  </td>
                  <td>
                    <Num
                      title="CMC security level"
                      text={e?.security.level ?? 'n/a'}
                      ids={e?.security.receiptIds ?? []}
                    />
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>

      <Panel
        title="Repeat LPs in this scan"
        aside={<span className="text-[13px] text-faint">{repeat?.repeatLps.length ?? 0} wallets</span>}
      >
        <p className="mb-3 max-w-[80ch] text-soft">{repeat?.definition}</p>
        {repeat && repeat.repeatLps.length > 0 && (
          <Table head={['Wallet', 'Tokens', 'Adds', 'Removes', 'Net', 'Where']}>
            {repeat.repeatLps.slice(0, 12).map((lp) => (
              <tr key={lp.wallet} className="border-b border-line/60 last:border-0">
                <td className="num" title={lp.wallet}>
                  {lp.label}
                </td>
                <td>
                  <Num
                    title="Tokens this wallet added to"
                    text={String(lp.tokenCount)}
                    ids={lp.receiptIds}
                    label="DERIVED"
                  />
                </td>
                <td className="num">{lp.adds}</td>
                <td className="num">{lp.removes}</td>
                <td>
                  <Num title="Net liquidity added" text={usd(lp.netUsd)} ids={lp.receiptIds} label="DERIVED" />
                </td>
                <td className="text-soft">{lp.tokens.map((token) => token.symbol).join(', ')}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

type Rules = MethodData['rules'];
const KEPT: [string, string, (r: Rules) => string][] = [
  ['DATA_SUSPECT', 'Bad data', (r) => `zero liquidity with volume, or turnover above ${r.suspectTurnover}x`],
  [
    'RISK_BLOCK',
    'Risky token or exit',
    (r) => `CMC security flags, or one LP pulled over ${r.risk.largestRemovePct}% in a day`,
  ],
  [
    'FRENZY',
    'Frenzy',
    (r) => `under ${r.frenzy.maxAgeHours}h old, above ${r.frenzy.turnover}x turnover, or freshly trending`,
  ],
  ['TOO_THIN', 'Too quiet', (r) => `turnover under ${r.thin.turnover}x and hourly moves under ${r.thin.hourlyVolPct}%`],
];

/** What the rules kept out of the ranking in this scan. The protection is the part the data can show today. */
function Kept({
  data,
  rules,
  onPick,
}: {
  data: ReadyRadar;
  rules: Rules | undefined;
  onPick: (value: (typeof FILTERS)[number]) => void;
}) {
  const total = KEPT.reduce((sum, [name]) => sum + (data.counts[name] ?? 0), 0);
  return (
    <section aria-labelledby="kept" className="overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4 pb-3">
        <h2 id="kept" className="text-base font-medium">
          Kept out of the ranking this scan: <span className="num !text-base">{total}</span> pools
        </h2>
        <span className="note">// same rules for every pool. select a box to see them.</span>
      </div>
      <div className="grid grid-cols-2 border-t border-line lg:grid-cols-4">
        {KEPT.map(([name, label, why]) => (
          <button
            key={name}
            type="button"
            onClick={() => onPick(name as (typeof FILTERS)[number])}
            className="border-line px-5 py-4 text-left hover:bg-raised [&:not(:last-child)]:border-r"
          >
            <span className="note block">{label.toLowerCase()}</span>
            <span className="num mt-1 block !text-2xl text-ink">{data.counts[name] ?? 0}</span>
            <span className="mt-1 block text-[12px] text-faint">{rules ? why(rules) : ''}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
