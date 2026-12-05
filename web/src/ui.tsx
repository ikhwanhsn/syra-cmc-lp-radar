import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { request, type Metric, type Receipt, type ReceiptRef } from './api';

export const usd = (value: number | null | undefined, compact = true): string => {
  if (value === null || value === undefined) return 'n/a';
  const abs = Math.abs(value);
  const text =
    compact && abs >= 1000
      ? abs.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })
      : abs < 1 && abs > 0
        ? abs.toPrecision(4)
        : abs.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${value < 0 ? '-' : ''}$${text}`;
};

export function formatMetric(metric: Metric): string {
  const v = metric.value;
  if (v === null) return 'n/a';
  switch (metric.unit) {
    case 'usd':
      return usd(v);
    case 'pct':
      return `${v.toFixed(1)}%`;
    case 'x':
      return `${v.toFixed(1)}x`;
    case 'hours':
      return v < 48 ? `${v.toFixed(1)}h` : `${(v / 24).toFixed(1)}d`;
    case 'count':
      return v.toLocaleString('en-US');
    default:
      return v.toFixed(0);
  }
}

export const short = (address: string) =>
  address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;

export function ago(ts: number | string, now = Date.now()): string {
  const seconds = Math.max(0, (now - (typeof ts === 'string' ? Date.parse(ts) : ts)) / 1000);
  if (seconds < 60) return `${Math.floor(seconds)}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86_400)}d ago`;
}

export const utc = (ts: number | string) => `${new Date(ts).toISOString().slice(0, 19).replace('T', ' ')} UTC`;

/* Receipts: every number can open the CMC calls behind it. */

interface ReceiptApi {
  open: (title: string, ids: string[]) => void;
}
const ReceiptContext = createContext<ReceiptApi>({ open: () => undefined });
export const useReceipts = () => useContext(ReceiptContext);

const registry = new Map<string, ReceiptRef>();
const seen = new WeakSet<ReceiptRef[]>();
export function registerReceipts(receipts: ReceiptRef[] | undefined): void {
  if (!receipts || seen.has(receipts)) return;
  seen.add(receipts);
  for (const receipt of receipts) registry.set(receipt.id, receipt);
}

export function ReceiptProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<{ title: string; ids: string[] } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (shown) dialog.current?.showModal();
  }, [shown]);
  useEffect(() => {
    const close = () => dialog.current?.close();
    addEventListener('hashchange', close);
    return () => removeEventListener('hashchange', close);
  }, []);
  const refs = shown?.ids.map((id) => registry.get(id)).filter((item): item is ReceiptRef => item !== undefined) ?? [];
  const [full, setFull] = useState<{ ids: string[]; receipts: Receipt[]; failed: boolean } | null>(null);
  useEffect(() => {
    if (!shown || shown.ids.length === 0) return;
    let alive = true;
    const { ids } = shown;
    request<{ receipts: Receipt[] }>(`/api/receipts?ids=${[...new Set(ids)].join(',')}`)
      .then((body) => alive && setFull({ ids, receipts: body.receipts, failed: false }))
      .catch(() => alive && setFull({ ids, receipts: [], failed: true }));
    return () => {
      alive = false;
    };
  }, [shown]);
  const loaded = full && full.ids === shown?.ids ? full : null;
  return (
    <ReceiptContext.Provider value={{ open: (title, ids) => setShown({ title, ids }) }}>
      {children}
      <dialog
        ref={dialog}
        onClose={() => setShown(null)}
        onClick={(event) => event.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(720px,94vw)] max-h-[84vh] rounded-2xl border border-line bg-panel p-0 text-ink backdrop:bg-black/70"
      >
        {shown && (
          <div className="p-5">
            <div className="mb-3 flex items-start justify-between gap-4">
              <div>
                <p className="note mb-1">// receipt</p>
                <h2 className="text-lg font-medium">{shown.title}</h2>
              </div>
              <button
                className="rounded-full border border-line px-4 py-1.5 text-soft hover:border-faint hover:text-ink"
                onClick={() => dialog.current?.close()}
              >
                Close
              </button>
            </div>
            {refs.length === 0 && (
              <p className="text-soft">
                This value has no CMC call behind it (not available on this plan, or not fetched).
              </p>
            )}
            <div className="grid gap-3">
              {refs.map((receipt) => (
                <ReceiptCard
                  key={receipt.id}
                  receipt={receipt}
                  // Ids restart with the server, so the time must match too.
                  proof={loaded?.receipts.find(
                    (item) => item.id === receipt.id && item.fetchedAt === receipt.fetchedAt,
                  )}
                  pending={!loaded}
                />
              ))}
            </div>
          </div>
        )}
      </dialog>
    </ReceiptContext.Provider>
  );
}

export function ReceiptCard({
  receipt,
  proof,
  pending,
}: {
  receipt: ReceiptRef;
  proof: Receipt | undefined;
  pending: boolean;
}) {
  const absent = pending ? 'loading' : 'no longer on the server, reload the page';
  const rows: [string, string][] = [
    ['Fetched', utc(receipt.fetchedAt)],
    ['Params', proof ? JSON.stringify(proof.params) : absent],
    ['Mode', `${receipt.mode}, ${receipt.cache}`],
    ['HTTP', `${receipt.httpStatus}, ${receipt.latencyMs} ms`],
    [
      'Credits',
      receipt.cmcStatus
        ? String(receipt.cmcStatus.credit_count)
        : receipt.mode === 'ws'
          ? '0.025 per message (from the CMC docs)'
          : 'n/a',
    ],
    ['SHA-256', proof?.sha256 ?? absent],
  ];
  return (
    <article className="rounded-xl border border-line bg-bg p-4">
      <h3 className="num mb-2 break-all text-accent">
        {receipt.method} {receipt.endpoint}
      </h3>
      <dl className="grid grid-cols-[76px_1fr] gap-x-3 gap-y-1 text-[13px]">
        {rows.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-faint">{name}</dt>
            <dd className="num break-all text-soft">{value}</dd>
          </div>
        ))}
      </dl>
      <pre className="num mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-all rounded bg-raised p-2 text-[12px] text-soft">
        {proof?.excerpt ?? ' '}
      </pre>
    </article>
  );
}

const LABEL_TEXT: Record<string, string> = { LIVE: 'live', CACHED: 'cached', RECORDED: 'recorded', DERIVED: 'derived' };

/** Every number is a button that opens its receipts. */
export function Num({
  title,
  text,
  ids,
  label,
  className = '',
}: {
  title: string;
  text: string;
  ids: string[];
  label?: string;
  className?: string;
}) {
  const { open } = useReceipts();
  const recorded = ids.some((id) => registry.get(id)?.cache === 'recorded');
  const source = label ?? (recorded ? 'RECORDED' : undefined);
  if (ids.length === 0) return <span className={`num text-faint ${className}`}>{text}</span>;
  return (
    <button
      type="button"
      title={`${title}. ${source ? `${LABEL_TEXT[source] ?? source}${label === 'DERIVED' && recorded ? ' from recorded calls' : ''}. ` : ''}Show the CMC call.`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        open(title, ids);
      }}
      className={`num whitespace-nowrap underline decoration-line decoration-dotted underline-offset-4 hover:decoration-accent ${className}`}
    >
      {text}
    </button>
  );
}

export function M({ title, metric, className }: { title: string; metric: Metric | undefined; className?: string }) {
  if (!metric) return <span className="num text-faint">n/a</span>;
  return (
    <Num
      title={metric.note ? `${title} (${metric.note})` : title}
      text={formatMetric(metric)}
      ids={metric.receiptIds}
      label={metric.label}
      className={className ?? ''}
    />
  );
}

/** The label of one or more receipts, with the cache age spelled out. */
export function SourceTag({ ids, derived }: { ids: string[]; derived?: boolean }) {
  const first = ids.map((id) => registry.get(id)).find(Boolean);
  if (!first) return null;
  const base =
    first.cache === 'recorded'
      ? 'RECORDED'
      : first.cache === 'live'
        ? `LIVE, fetched ${ago(first.fetchedAt)}`
        : `CACHED, fetched ${ago(first.fetchedAt)}`;
  return <span className="text-[12px] text-faint">{derived ? `DERIVED from ${base}` : base}</span>;
}

const CLASS_STYLE: Record<string, string> = {
  COOLED_RUNNER: 'border-accent bg-accent text-on-accent font-medium',
  WATCH: 'border-line bg-raised text-ink',
  TOO_THIN: 'border-line text-faint',
  FRENZY: 'border-warn/40 text-warn',
  RISK_BLOCK: 'border-bad/40 text-bad',
  DATA_SUSPECT: 'border-line text-faint',
};
const CLASS_NAME: Record<string, string> = {
  COOLED_RUNNER: 'Cooled runner',
  WATCH: 'Watch',
  TOO_THIN: 'Too thin',
  FRENZY: 'Frenzy',
  RISK_BLOCK: 'Risk block',
  DATA_SUSPECT: 'Data suspect',
};
export const className = (value: string) => CLASS_NAME[value] ?? value;

export function ClassTag({ value }: { value: string }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] ${CLASS_STYLE[value] ?? 'border-line'}`}
    >
      {className(value)}
    </span>
  );
}

export function Panel({
  title,
  aside,
  children,
  pad = true,
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  pad?: boolean;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-panel">
      {title && (
        <header className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4 pb-3">
          <h2 className="text-base font-medium">{title}</h2>
          {aside}
        </header>
      )}
      <div className={pad ? 'px-5 pb-5' : 'pb-1'}>{children}</div>
    </section>
  );
}

export function Notice({ children, tone = 'soft' }: { children: ReactNode; tone?: 'soft' | 'bad' }) {
  return (
    <div
      className={`rounded-2xl border px-5 py-4 ${tone === 'bad' ? 'border-bad/50 text-bad' : 'border-line text-soft'} bg-panel`}
    >
      {children}
    </div>
  );
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line">
            {head.map((cell, index) => (
              <th key={index} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Page heading in Syra's style: a code-comment caption, then a light display title. */
export function PageHead({ note, title, children }: { note: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div>
      <p className="note mb-2">// {note}</p>
      <h1 className="display text-3xl sm:text-4xl">{title}</h1>
      {children && <div className="mt-3 max-w-[75ch] text-soft">{children}</div>}
    </div>
  );
}

/** A command or address with a copy button. */
export function CopyLine({ text, className = '' }: { text: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div
      className={`flex min-w-0 max-w-full items-center gap-2 rounded-xl border border-line bg-bg py-1.5 pr-1.5 pl-4 ${className}`}
    >
      <code className="num min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-1.5 !text-[12px]">{text}</code>
      <button
        type="button"
        onClick={() =>
          void navigator.clipboard?.writeText(text).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          })
        }
        className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-[12px] text-soft hover:border-faint hover:text-ink"
      >
        {done ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
