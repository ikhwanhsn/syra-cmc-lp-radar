import type { MethodData, ReadyRadar } from './api';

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
export function Kept({
  data,
  rules,
  onPick,
}: {
  data: ReadyRadar;
  rules: Rules | undefined;
  onPick?: (value: string) => void;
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
            onClick={() => (onPick ? onPick(name) : (location.hash = '#/radar'))}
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
