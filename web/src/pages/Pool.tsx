import { useState, type FormEvent } from 'react';
import { request, useApi, type PoolData } from '../api';
import { PriceChart } from '../Chart';
import { ClassTag, CopyLine, M, Notice, Num, Panel, SourceTag, Table, registerReceipts, short, usd, utc } from '../ui';

export function Pool({ address }: { address: string }) {
  const { data, error, reload } = useApi<PoolData>(`/api/pool/${address}?receipts=compact`, 60_000);
  registerReceipts(data?.receipts);
  if (error && !data) return <Notice tone="bad">Could not load this pool: {error}</Notice>;
  if (!data) return <Notice>Loading the pool. Keyless calls can take up to a minute.</Notice>;

  const { row, plan } = data;
  const { pool, enrichment: e, verdict, score } = row;
  const repeat = new Set(data.repeatWallets);
  return (
    <div className="grid gap-5">
      <div>
        <a href="#/radar" className="note hover:text-ink">
          // all pools
        </a>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="display text-3xl sm:text-4xl">{pool.name}</h1>
          <ClassTag value={verdict.classification} />
          {score && (
            <span className="text-soft">
              score <span className="num text-ink">{score.total}</span> of 100
            </span>
          )}
        </div>
        <p className="mt-2 text-soft">{data.exit}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <CopyLine text={pool.address} className="w-full max-w-[520px]" />
          {pool.dex === 'meteora-dlmm' && (
            <a
              href={`https://app.meteora.ag/dlmm/${pool.address}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-line px-4 py-2 text-[13px] text-soft hover:border-faint hover:text-ink"
            >
              Open on Meteora
            </a>
          )}
          {pool.chain === 'solana' && (
            <a
              href={`https://solscan.io/account/${pool.address}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-line px-4 py-2 text-[13px] text-soft hover:border-faint hover:text-ink"
            >
              Solscan
            </a>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-2xl border border-line bg-panel px-5 py-5 sm:grid-cols-4 lg:grid-cols-8">
        {(
          [
            ['Price', pool.priceUsd],
            ['Liquidity', pool.liquidity],
            ['Volume 24h', pool.volume24h],
            ['Turnover', pool.turnover],
            ['Pool age', e?.ageHours],
            ['Hourly vol', e?.hourlyVol],
            ['Below high', e?.drawdown],
            ['Holders', e?.holders],
          ] as const
        ).map(([name, metric]) => (
          <div key={name}>
            <dt className="note">{name}</dt>
            <dd>
              <M title={name} metric={metric} className="!text-[15px]" />
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Hourly close" aside={<SourceTag ids={data.chartReceiptIds} />}>
          <PriceChart rows={data.chart as number[][]} bandBottom={plan.band.bottomUsd} bandTop={plan.band.topUsd} />
          <p className="mt-2 text-[13px] text-faint">
            {e?.candleSource === 'pool'
              ? 'Metrics use pool candles.'
              : 'CMC returned no candles for this pool address, so metrics use the token’s candles.'}
          </p>
        </Panel>
        <Panel title="Plan" aside={<SourceTag ids={plan.receiptIds} derived />}>
          <p className="mb-3">{plan.headline}</p>
          <ul className="grid gap-2 text-soft">
            <li>{plan.band.shape}</li>
            <li>{plan.hold}</li>
            <li>{plan.size}</li>
            <li>{plan.regimeNote}</li>
          </ul>
          <h3 className="mt-4 mb-1 font-medium">Leave when</h3>
          <ul className="grid list-disc gap-1 pl-5 text-soft">
            {plan.exits.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-faint">{plan.disclaimer}</p>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Rule checks" pad={false}>
          <Table head={['', 'Rule', 'Input']}>
            {verdict.checks.map((check) => (
              <tr key={check.rule} className="border-b border-line/60 last:border-0">
                <td className={check.passed === null ? 'text-faint' : check.passed ? 'text-good' : 'text-bad'}>
                  {check.passed === null ? 'Unknown' : check.passed ? 'Pass' : 'Fail'}
                </td>
                <td className="text-soft">{check.rule}</td>
                <td>
                  <Num
                    title={check.rule}
                    text={check.detail}
                    ids={check.receiptIds}
                    label="DERIVED"
                    className="!whitespace-normal text-left"
                  />
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
        <div className="grid content-start gap-5">
          {score && (
            <Panel title="Score" pad={false}>
              <Table head={['Part', 'Points', 'Why']}>
                {score.parts.map((part) => (
                  <tr key={part.name} className="border-b border-line/60 last:border-0">
                    <td>{part.name}</td>
                    <td className="num whitespace-nowrap">
                      {part.points} / {part.max}
                    </td>
                    <td className="text-soft">{part.detail}</td>
                  </tr>
                ))}
              </Table>
            </Panel>
          )}
          <Panel title="Watch this pool">
            <WatchForm
              address={address}
              bottom={plan.band.bottomUsd}
              top={plan.band.topUsd}
              watched={data.watched}
              onDone={reload}
            />
          </Panel>
          {data.meteora && (
            <Panel title="Fee data (non-CMC)">
              {'error' in data.meteora ? (
                <p className="text-soft">{data.meteora.error}</p>
              ) : (
                <p className="text-soft">
                  From Meteora&apos;s public API: bin step{' '}
                  <Num title="Bin step" text={String(data.meteora.binStep)} ids={[data.meteora.receiptId]} />, base fee{' '}
                  <Num title="Base fee" text={`${data.meteora.baseFeePct}%`} ids={[data.meteora.receiptId]} />, fees
                  over TVL in 24h{' '}
                  <Num
                    title="Fee over TVL"
                    text={data.meteora.feeTvlPct === null ? 'n/a' : `${data.meteora.feeTvlPct.toFixed(2)}%`}
                    ids={[data.meteora.receiptId]}
                  />
                  . Not used in the score.
                </p>
              )}
            </Panel>
          )}
        </div>
      </div>

      <Panel title="LP events" aside={<SourceTag ids={e?.flow?.receiptIds ?? []} />}>
        {e?.flow && (
          <p className="mb-3 text-soft">
            <Num
              title="Adds"
              text={`${e.flow.adds} adds, ${usd(e.flow.addUsd)}`}
              ids={e.flow.receiptIds}
              label="DERIVED"
              className="text-ink"
            />{' '}
            and{' '}
            <Num
              title="Removes"
              text={`${e.flow.removes} removes, ${usd(e.flow.removeUsd)}`}
              ids={e.flow.receiptIds}
              label="DERIVED"
              className="text-ink"
            />{' '}
            from {e.flow.makers} wallets in{' '}
            {e.flow.complete
              ? 'the last 24h'
              : `the last ${e.flow.coverageHours.toFixed(1)}h (as far back as this scan read)`}
            , events of $100 or more.{' '}
            {e.flow.sharedPools > 1 &&
              `CMC events carry no pool address, so these cover all ${e.flow.sharedPools} ${pool.target.symbol}/${pool.quote.symbol} pools on this DEX.`}
          </p>
        )}
        {data.events.length === 0 ? (
          <p className="text-soft">No events in the history this scan read.</p>
        ) : (
          <Table head={['Time', 'Type', 'USD', 'Wallet', 'Transaction']}>
            {data.events.slice(0, 25).map((event) => (
              <tr key={event.id} className="border-b border-line/60 last:border-0">
                <td className="num whitespace-nowrap text-soft">{utc(event.ts)}</td>
                <td className={event.type === 'add' ? 'text-good' : 'text-soft'}>{event.type}</td>
                <td>
                  <Num title={`LP ${event.type}`} text={usd(event.usd)} ids={[event.receiptId]} />
                </td>
                <td className="num" title={event.maker}>
                  {short(event.maker)}
                  {repeat.has(event.maker) && <span className="ml-2 font-sans text-accent">repeat LP</span>}
                </td>
                <td className="num text-soft" title={event.tx}>
                  {short(event.tx)}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <SyraPreview address={address} />
    </div>
  );
}

function WatchForm({
  address,
  bottom,
  top,
  watched,
  onDone,
}: {
  address: string;
  bottom: number | null;
  top: number | null;
  watched: boolean;
  onDone: () => void;
}) {
  const [low, setLow] = useState(bottom ? String(Number(bottom.toPrecision(5))) : '');
  const [high, setHigh] = useState(top ? String(Number(top.toPrecision(5))) : '');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await request('/api/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pool: address,
          ...(low ? { bandBottom: Number(low) } : {}),
          ...(high ? { bandTop: Number(high) } : {}),
        }),
      });
      setMessage('Saved to the watchlist.');
      onDone();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const field = 'num w-full rounded-xl border border-line bg-bg px-3 py-2.5';
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="text-[13px] text-soft">
        Band bottom (USD)
        <input className={field} inputMode="decimal" value={low} onChange={(event) => setLow(event.target.value)} />
      </label>
      <label className="text-[13px] text-soft">
        Band top (USD)
        <input className={field} inputMode="decimal" value={high} onChange={(event) => setHigh(event.target.value)} />
      </label>
      <button
        disabled={busy}
        className="rounded-full bg-accent px-5 py-2.5 font-medium text-on-accent hover:bg-[#ff7240] disabled:opacity-60"
      >
        {watched ? 'Update watch' : 'Watch pool'}
      </button>
      {message && (
        <p className="text-soft sm:col-span-3" role="status">
          {message}
        </p>
      )}
    </form>
  );
}

function SyraPreview({ address }: { address: string }) {
  const { data } = useApi<{ previewEnabled: boolean }>('/api/syra/status');
  const [result, setResult] = useState<string | null>(null);
  if (!data?.previewEnabled) return null;
  const run = async () => {
    setResult('Asking Syra LP…');
    try {
      const body = await request<object>('/api/syra/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pool: address, depositSol: 0.1 }),
      });
      setResult(JSON.stringify(body, null, 2));
    } catch (error) {
      setResult((error as Error).message);
    }
  };
  return (
    <Panel title="Preview in Syra LP">
      <p className="mb-3 text-soft">
        Asks Syra LP for a 0.1 SOL preview. This app cannot confirm, open or sign anything.
      </p>
      <button onClick={() => void run()} className="rounded-full border border-line px-5 py-2.5 hover:border-accent">
        Preview in Syra LP
      </button>
      {result && (
        <pre className="num mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded bg-bg p-3 text-[12px]">
          {result}
        </pre>
      )}
    </Panel>
  );
}
