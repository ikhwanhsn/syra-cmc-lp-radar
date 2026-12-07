import { useApi, type FindingsData, type ReadyRadar } from './api';
import { utc } from './ui';

const REPO = 'https://github.com/ikhwanhsn/syra-cmc-lp-radar';
const KEPT = ['DATA_SUSPECT', 'RISK_BLOCK', 'FRENZY', 'TOO_THIN'];

/** One dated sentence from the scan the visitor is looking at. */
export function Headline({ scan }: { scan: ReadyRadar }) {
  const checked = scan.rows.filter((row) => row.enrichment).length;
  const kept = KEPT.reduce((sum, name) => sum + (scan.counts[name] ?? 0), 0);
  const cooled = scan.counts.COOLED_RUNNER ?? 0;
  return (
    <p className="rounded-2xl border border-line bg-bg/60 px-4 py-3 text-soft">
      <span className="note block">// {utc(scan.finishedAt).slice(0, 16)} UTC</span>
      The scan read {scan.stats.fetched} Meteora DLMM pools and <span className="text-ink">kept {kept} out</span> of the
      ranking. Of {checked} checked in depth, <span className="text-ink">{cooled} passed every cooled-runner rule</span>
      .
    </p>
  );
}

const pct = (value: number | null) => (value === null ? 'n/a' : `${value.toFixed(1)}%`);

/** Where the cooled-runner idea stands, straight from docs/findings.json. */
export function Thesis() {
  const { data } = useApi<FindingsData>('/api/findings');
  if (!data) return null;
  const cooled = data.classes.find((row) => row.cls === 'COOLED_LIKE');
  const frenzy = data.classes.find((row) => row.cls === 'FRENZY_LIKE');
  return (
    <div className="rounded-2xl border border-line bg-panel px-5 py-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-warn/50 px-2.5 py-0.5 text-[12px] text-warn">
          {data.status === 'INCONCLUSIVE' ? 'Thesis: not proven yet' : 'Thesis: see finding'}
        </span>
        <span className="note">
          // replay of {utc(data.at).slice(0, 10)}, {data.tried} tokens
        </span>
      </div>
      <p className="mt-3 max-w-[70ch] text-soft">
        The idea behind the ranking is that pools which ran and then cooled are calmer places to LP than a frenzy. A
        14-day replay is too small to confirm it, and we say so.
      </p>
      {cooled && frenzy && (
        <dl className="mt-4 grid max-w-[560px] grid-cols-2 gap-4">
          {[cooled, frenzy].map((row) => (
            <div key={row.cls}>
              <dt className="note">{row.cls === 'COOLED_LIKE' ? 'cooled-like' : 'frenzy-like'}</dt>
              <dd className="mt-1">
                <span className="num !text-xl text-ink">{pct(row.maxDrawdown)}</span>
                <span className="text-[13px] text-faint">
                  {' '}
                  median next-24h drop, {row.samples} samples, {row.tokens} tokens
                </span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-4 text-[13px] text-faint">
        Not LP profit: no fee data and no impermanent loss. Bar for a verdict: 10 samples and 5 tokens per class.{' '}
        <a className="underline underline-offset-4 hover:text-ink" href={`${REPO}/blob/main/docs/findings.md`}>
          Full replay
        </a>
      </p>
    </div>
  );
}
