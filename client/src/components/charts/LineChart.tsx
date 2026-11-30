import { useLayoutEffect, useMemo, useRef, useState } from 'react';

export interface Series {
  id: string;
  label: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

interface Props {
  series: Series[];
  /** x labels for each index (tooltip + axis) */
  xLabels: string[];
  /** small markers along the baseline, e.g. errors per second */
  markers?: { values: number[]; color: string; label: string };
  height?: number;
  yLabel?: string;
  formatX?: (i: number) => string;
}

/** Round axis: 4 ticks on a 1/2/2.5/5 × 10ⁿ step. */
function niceScale(v: number): { max: number; ticks: number[] } {
  const raw = Math.max(10, v) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw) ?? raw;
  const max = Math.ceil(v / step) * step || step * 4;
  const ticks: number[] = [];
  for (let t = 0; t <= max + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
  return { max, ticks };
}

/**
 * Lightweight responsive SVG line chart: 2px lines, recessive grid, crosshair + tooltip on hover,
 * legend for 2+ series. Colors come from theme tokens so it follows light/dark themes.
 */
export function LineChart({ series, xLabels, markers, height = 220, yLabel, formatX }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = xLabels.length;
  const pad = { l: 36, r: 12, t: 12, b: 26 };
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  const { max, ticks } = useMemo(() => niceScale(Math.max(1, ...series.flatMap((s) => s.values))), [series]);
  const x = (i: number) => pad.l + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => pad.t + h - (Math.min(v, max) / max) * h;
  const xTickEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 70))));

  const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = n <= 1 ? 0 : Math.round(((px - pad.l) / w) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  const tipLeft = hover != null ? Math.min(width - 160, Math.max(0, x(hover) + 12)) : 0;

  return (
    <div className="w-full">
      {series.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted">
          {series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1.5">
              <svg width="18" height="6" aria-hidden>
                <line x1="1" y1="3" x2="17" y2="3" stroke={s.color} strokeWidth="2" strokeDasharray={s.dashed ? '4 3' : undefined} strokeLinecap="round" />
              </svg>
              {s.label}
            </span>
          ))}
          {markers && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: markers.color }} />
              {markers.label}
            </span>
          )}
        </div>
      )}
      <div ref={wrap} className="relative w-full">
        <svg width={width} height={height} role="img" aria-label={`${series.map((s) => s.label).join(' and ')} chart`} className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth="1" strokeDasharray={t === 0 ? undefined : '2 4'} />
              <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="10" fill="var(--muted)">
                {t}
              </text>
            </g>
          ))}
          {yLabel && (
            <text x={10} y={pad.t + h / 2} fontSize="10" fill="var(--muted)" transform={`rotate(-90 10 ${pad.t + h / 2})`} textAnchor="middle">
              {yLabel}
            </text>
          )}
          {xLabels.map((lbl, i) =>
            i % xTickEvery === 0 || i === n - 1 ? (
              <text key={i} x={x(i)} y={height - 8} fontSize="10" fill="var(--muted)" textAnchor="middle">
                {formatX ? formatX(i) : lbl}
              </text>
            ) : null,
          )}
          {series.map((s) => (
            <path
              key={s.id}
              d={path(s.values)}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={s.dashed ? '5 4' : undefined}
              opacity={s.dashed ? 0.8 : 1}
            />
          ))}
          {markers?.values.map((v, i) =>
            v > 0 ? <circle key={i} cx={x(i)} cy={pad.t + h} r={4} fill={markers.color} stroke="var(--surface)" strokeWidth="2" /> : null,
          )}
          {hover != null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + h} stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 3" />
              {series.map((s) => (
                <circle key={s.id} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r={4.5} fill={s.color} stroke="var(--surface)" strokeWidth="2" />
              ))}
            </g>
          )}
          <rect
            x={pad.l}
            y={pad.t}
            width={w}
            height={h + 10}
            fill="transparent"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
        {hover != null && (
          <div className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs shadow-xl" style={{ left: tipLeft }}>
            <div className="mb-1 font-semibold text-fg">{xLabels[hover]}</div>
            {series.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="font-mono text-fg">{Math.round(s.values[hover] ?? 0)}</span>
              </div>
            ))}
            {markers && (markers.values[hover] ?? 0) > 0 && (
              <div className="flex items-center justify-between gap-4 text-muted">
                <span>{markers.label}</span>
                <span className="font-mono text-fg">{markers.values[hover]}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
