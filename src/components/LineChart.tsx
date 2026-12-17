import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { niceTicks } from './format';
import type { Look } from './format';
import { Swatch } from './ui';

export interface Series {
  key: string;
  name: string;
  look: Look;
  points: [number, number][];
}

interface Props {
  title: string;
  series: Series[];
  xLabel: string;
  yLabel: string;
  xMax: number;
  /** Draw high x values on the left. */
  reverse?: boolean;
  /** Hold each value until the next point. */
  step?: boolean;
  formatX: (x: number) => string;
  formatY: (y: number) => string;
}

const W = 560;
const H = 300;
const M = { l: 58, r: 14, t: 12, b: 44 };

function valueAt(points: [number, number][], x: number, step?: boolean): number {
  if (step) {
    let y = points[0][1];
    for (const p of points) if (p[0] <= x + 1e-9) y = p[1];
    return y;
  }
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if ((x0 - x) * (x1 - x) <= 0 && x0 !== x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points[0][1];
}

export function LineChart({ title, series, xLabel, yLabel, xMax, reverse, step, formatX, formatY }: Props) {
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  const yMax = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p[1]))) * 1.06;
  const sx = (x: number) => M.l + ((reverse ? xMax - x : x) / xMax) * (W - M.l - M.r);
  const sy = (y: number) => H - M.b - (y / yMax) * (H - M.t - M.b);
  const path = (s: Series) =>
    s.points
      .map(([x, y], i) => {
        const [px, py] = [sx(x).toFixed(1), sy(y).toFixed(1)];
        return i === 0 ? `M${px},${py}` : step ? `H${px}V${py}` : `L${px},${py}`;
      })
      .join('');
  const onKey = (e: KeyboardEvent) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const delta = (dir * (reverse ? -1 : 1) * xMax) / 40;
    setAt((x) => (x === null ? (reverse ? xMax : 0) : Math.min(xMax, Math.max(0, x + delta))));
  };
  return (
    <figure className="chart">
      <figcaption id={id}>{title}</figcaption>
      <ul className="legend">
        {series.map((s) => (
          <li key={s.key}><Swatch look={s.look} />{s.name}</li>
        ))}
      </ul>
      <div className="plot">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby={id}
          tabIndex={0}
          onKeyDown={onKey}
          onBlur={() => setAt(null)}
          onPointerLeave={() => setAt(null)}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const share = (((e.clientX - box.left) / box.width) * W - M.l) / (W - M.l - M.r);
            setAt(Math.min(1, Math.max(0, reverse ? 1 - share : share)) * xMax);
          }}
        >
          {niceTicks(yMax).map((y) => (
            <g key={y}>
              <line className="grid" x1={M.l} x2={W - M.r} y1={sy(y)} y2={sy(y)} />
              <text x={M.l - 8} y={sy(y) + 4} textAnchor="end">{formatY(y)}</text>
            </g>
          ))}
          {niceTicks(xMax).map((x) => (
            <text key={x} x={sx(x)} y={H - M.b + 18} textAnchor="middle">{formatX(x)}</text>
          ))}
          <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle">{xLabel}</text>
          <text className="y-label" transform={`translate(12 ${(H - M.b + M.t) / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
          {series.map((s) => (
            <path key={s.key} d={path(s)} fill="none" stroke={s.look.color} strokeDasharray={s.look.dash} strokeWidth="2.25" strokeLinejoin="round" />
          ))}
          {at !== null && (
            <g>
              <line className="crosshair" x1={sx(at)} x2={sx(at)} y1={M.t} y2={H - M.b} />
              {series.map((s) => (
                <circle key={s.key} cx={sx(at)} cy={sy(valueAt(s.points, at, step))} r="4" fill={s.look.color} stroke="var(--panel)" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
        {at !== null && (
          <div className="tooltip" role="status" style={{ left: `${(sx(at) / W) * 100}%`, transform: `translateX(${sx(at) > W / 2 ? 'calc(-100% - 12px)' : '12px'})` }}>
            <strong>{formatX(at)} {xLabel.toLowerCase()}</strong>
            {series.map((s) => (
              <div key={s.key}><Swatch look={s.look} /><span>{s.name}</span><b>{formatY(valueAt(s.points, at, step))}</b></div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
