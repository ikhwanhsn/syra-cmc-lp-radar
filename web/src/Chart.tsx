import { useEffect, useRef, useState } from 'react';
import { usd, utc } from './ui';

type Row = number[]; // [ts, open, high, low, close, volume]

/** Hourly closes with a crosshair. Highs and lows are left out: CMC token candles contain bad wicks. */
export function PriceChart({
  rows,
  bandBottom,
  bandTop,
}: {
  rows: Row[];
  bandBottom: number | null;
  bandTop: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(280, entry.contentRect.width)));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  if (rows.length < 2) return <p className="text-soft">CMC returned no usable candles for this token.</p>;
  const height = 250;
  const pad = { left: 4, right: 74, top: 10, bottom: 24 };
  const closes = rows.map((row) => row[4] as number);
  const bounds = [...closes, ...(bandBottom === null ? [] : [bandBottom])];
  const min = Math.min(...bounds);
  const max = Math.max(...bounds);
  const span = max - min || max || 1;
  const t0 = rows[0]?.[0] as number;
  const t1 = rows.at(-1)?.[0] as number;
  const x = (ts: number) => pad.left + ((ts - t0) / (t1 - t0 || 1)) * (width - pad.left - pad.right);
  const y = (price: number) => pad.top + (1 - (price - min) / span) * (height - pad.top - pad.bottom);
  const path = rows
    .map((row, index) => `${index ? 'L' : 'M'}${x(row[0] as number).toFixed(1)},${y(row[4] as number).toFixed(1)}`)
    .join('');
  const ticks = [min, min + span / 2, max];
  const point = hover === null ? null : rows[hover];

  const onMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ts = t0 + ((event.clientX - rect.left - pad.left) / (width - pad.left - pad.right)) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < rows.length; i++) {
      if (Math.abs((rows[i]?.[0] as number) - ts) < Math.abs((rows[best]?.[0] as number) - ts)) best = i;
    }
    setHover(best);
  };

  return (
    <div ref={box} className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Hourly closing price, ${usd(min)} to ${usd(max)}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" />
            <text
              x={width - pad.right + 8}
              y={y(tick) + 4}
              fill="var(--color-faint)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {usd(tick, false)}
            </text>
          </g>
        ))}
        {bandBottom !== null && bandTop !== null && (
          <rect
            x={pad.left}
            width={width - pad.left - pad.right}
            y={y(bandTop)}
            height={Math.max(0, y(bandBottom) - y(bandTop))}
            fill="var(--color-accent)"
            opacity="0.07"
          />
        )}
        <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" />
        {bandBottom !== null && bandTop !== null && (
          <text
            x={width - pad.right - 8}
            y={y(bandBottom) + 15}
            textAnchor="end"
            fill="var(--color-soft)"
            fontSize="11"
            fontFamily="var(--font-mono)"
          >
            reference band, bottom
          </text>
        )}
        {[rows[0], rows[Math.floor(rows.length / 2)], rows.at(-1)].map((row, index) => (
          <text
            key={index}
            x={x(row?.[0] as number)}
            y={height - 6}
            textAnchor={index === 0 ? 'start' : index === 1 ? 'middle' : 'end'}
            fill="var(--color-faint)"
            fontSize="11"
          >
            {new Date(row?.[0] as number).toISOString().slice(5, 10)}
          </text>
        ))}
        {point && (
          <g>
            <line
              x1={x(point[0] as number)}
              x2={x(point[0] as number)}
              y1={pad.top}
              y2={height - pad.bottom}
              stroke="var(--color-faint)"
            />
            <circle
              cx={x(point[0] as number)}
              cy={y(point[4] as number)}
              r="4"
              fill="var(--color-accent)"
              stroke="var(--color-panel)"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
      {point && (
        <div
          className="num pointer-events-none absolute top-1 rounded border border-line bg-raised px-2.5 py-1.5 text-[12px]"
          style={x(point[0] as number) > width / 2 ? { left: 8 } : { right: pad.right + 8 }}
        >
          <div className="text-faint">{utc(point[0] as number)}</div>
          <div>close {usd(point[4] as number, false)}</div>
          <div>volume {usd(point[5] as number)}</div>
        </div>
      )}
    </div>
  );
}
