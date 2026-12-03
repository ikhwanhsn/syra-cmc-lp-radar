import { useEffect, useRef, useState } from 'react';
import type { ReadyRadar } from './api';
import { className } from './ui';

type Row = ReadyRadar['rows'][number];
type Dot = { row: Row; drawdown: number; turnover: number };

/** Log axis limits for turnover. Values outside sit on the edge. */
const T_MIN = 1;
const T_MAX = 100;
const TICKS = [1, 10, 100];

const TONE: Record<string, { fill: string; stroke: string; size: number }> = {
  COOLED_RUNNER: { fill: 'var(--color-accent)', stroke: 'var(--color-accent)', size: 12 },
  WATCH: { fill: '#8e8a80', stroke: '#8e8a80', size: 8 },
  TOO_THIN: { fill: 'transparent', stroke: '#8e8a80', size: 8 },
  FRENZY: { fill: 'transparent', stroke: 'var(--color-warn)', size: 8 },
  RISK_BLOCK: { fill: 'transparent', stroke: 'var(--color-bad)', size: 8 },
};

/** Each checked pool by how far it cooled and how hard it trades. The table below has the same numbers. */
export function PoolField({ rows, band }: { rows: Row[]; band: { x: [number, number]; y: [number, number] } }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(520);
  const [hover, setHover] = useState<Dot | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(280, entry.contentRect.width)));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const height = 264;
  const pad = { left: 38, right: 10, top: 10, bottom: 34 };
  const x = (value: number) => pad.left + (Math.min(100, Math.max(0, value)) / 100) * (width - pad.left - pad.right);
  const y = (value: number) => {
    const clamped = Math.min(T_MAX, Math.max(T_MIN, value));
    return pad.top + (1 - Math.log(clamped / T_MIN) / Math.log(T_MAX / T_MIN)) * (height - pad.top - pad.bottom);
  };
  const dots = rows
    .flatMap((row): Dot[] => {
      const drawdown = row.enrichment?.drawdown.value ?? null;
      const turnover = row.pool.turnover.value;
      return drawdown === null || turnover === null || !TONE[row.verdict.classification]
        ? []
        : [{ row, drawdown, turnover }];
    })
    // Cooled runners last, so nothing covers them.
    .sort((a, b) => weight(a) - weight(b));
  const classes = Object.keys(TONE).filter((name) => dots.some((dot) => dot.row.verdict.classification === name));

  return (
    <figure ref={box} className="relative min-w-0">
      <svg
        width={width}
        height={height}
        role="group"
        aria-label={`Turnover against drop from the 14-day high, ${dots.length} pools`}
      >
        <rect
          x={x(band.x[0])}
          y={y(band.y[1])}
          width={x(band.x[1]) - x(band.x[0])}
          height={y(band.y[0]) - y(band.y[1])}
          fill="var(--color-accent)"
          fillOpacity="0.08"
          stroke="var(--color-accent)"
          strokeOpacity="0.45"
          strokeDasharray="3 3"
        />
        <text
          x={x(band.x[0]) + 8}
          y={y(band.y[1]) + 16}
          fill="var(--color-soft)"
          fontSize="11"
          fontFamily="var(--font-mono)"
        >
          cooled zone
        </text>
        {TICKS.map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" />
            <text
              x={pad.left - 8}
              y={y(tick) + 4}
              textAnchor="end"
              fill="var(--color-faint)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {tick}x
            </text>
          </g>
        ))}
        {[0, 50, 100].map((tick) => (
          <text
            key={tick}
            x={x(tick)}
            y={height - 16}
            textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'}
            fill="var(--color-faint)"
            fontSize="11"
            fontFamily="var(--font-mono)"
          >
            {tick === 50 ? '50% below 14-day high' : `${tick}%`}
          </text>
        ))}
        {dots.map((dot) => {
          const tone = TONE[dot.row.verdict.classification]!;
          const cx = x(dot.drawdown);
          const cy = y(dot.turnover);
          const active = hover?.row.pool.address === dot.row.pool.address;
          return (
            <a
              key={dot.row.pool.address}
              href={`#/pool/${dot.row.pool.address}`}
              aria-label={`${dot.row.pool.name}, ${className(dot.row.verdict.classification)}, turnover ${dot.turnover.toFixed(1)}x, ${dot.drawdown.toFixed(0)}% below high`}
              onPointerEnter={() => setHover(dot)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(dot)}
              onBlur={() => setHover(null)}
            >
              <rect x={cx - 11} y={cy - 11} width="22" height="22" fill="transparent" />
              <rect
                x={cx - tone.size / 2}
                y={cy - tone.size / 2}
                width={tone.size}
                height={tone.size}
                transform={dot.row.verdict.classification === 'RISK_BLOCK' ? `rotate(45 ${cx} ${cy})` : undefined}
                fill={active ? tone.stroke : tone.fill}
                stroke={active ? 'var(--color-ink)' : tone.stroke}
                strokeWidth="1.5"
              />
            </a>
          );
        })}
      </svg>
      {hover && (
        <div
          className="num pointer-events-none absolute z-10 rounded-lg border border-line bg-raised px-3 py-2 text-[12px]"
          style={{
            top: Math.max(0, y(hover.turnover) - 70),
            ...(x(hover.drawdown) > width / 2
              ? { right: width - x(hover.drawdown) + 14 }
              : { left: x(hover.drawdown) + 14 }),
          }}
        >
          <div className="text-ink">{hover.row.pool.name}</div>
          <div className="text-soft">{className(hover.row.verdict.classification)}</div>
          <div className="text-faint">
            {hover.turnover.toFixed(1)}x, {hover.drawdown.toFixed(0)}% below
          </div>
        </div>
      )}
      <figcaption className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="note">// fig. 01 · turnover by drop, {dots.length} pools</span>
        {classes.map((name) => (
          <span key={name} className="inline-flex items-center gap-1.5 text-[12px] text-soft">
            <span
              aria-hidden="true"
              className={`inline-block size-2 border ${name === 'RISK_BLOCK' ? 'rotate-45' : ''}`}
              style={{ background: TONE[name]!.fill, borderColor: TONE[name]!.stroke }}
            />
            {className(name)}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

const weight = (dot: Dot) => (dot.row.verdict.classification === 'COOLED_RUNNER' ? 1 : 0);
