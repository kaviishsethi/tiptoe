import { useId, type KeyboardEvent, type PointerEvent } from 'react';
import type { GrowthPoint } from '../lib/growth.ts';
import { formatWhole } from '../lib/money.ts';
import { useWidth } from '../lib/useWidth.ts';

const HEIGHT = 250;
/** Room under the plot for the times. */
const FOOT = 30;
/** Times closer together than this would run into each other. */
const APART = 76;
const TOP = 16;
/** The fill needs somewhere to fade under the lowest point. With axes, the lowest amounts are there too. */
const BOTTOM = { bare: 64, axes: 34 };
/** Room for the dot at today's end of the line. */
const RIGHT = 9;

interface GrowthChartProps {
  points: GrowthPoint[];
  /** Index of the point being looked at, or null. */
  chosen: number | null;
  onChoose: (index: number | null) => void;
  /** The chosen point in words, for people who can't see the line. */
  describe: (point: GrowthPoint) => string;
  /** Times to name along the bottom, in order, as far as they fit. The last always does. Dollars then go up the side. */
  moments?: Moment[];
}

export interface Moment {
  time: number;
  label: string;
}

/** What the fund was worth, against what was put in. Drag, hover or use the arrow keys to read any moment. */
export function GrowthChart({ points, chosen, onChoose, describe, moments }: GrowthChartProps) {
  const [frame, width] = useWidth<HTMLDivElement>();
  const id = useId();

  const first = points[0]!;
  const last = points.at(-1)!;
  const height = moments ? HEIGHT + FOOT : HEIGHT;
  const values = points.flatMap(({ value, putIn }) => [value, putIn]);
  const high = Math.max(...values);
  // A nearly flat line stays nearly flat, instead of filling the frame with pennies.
  const span = Math.max(high - Math.min(...values), high * 0.04, 1);
  const middle = (high + Math.min(...values)) / 2;
  const dollars = moments ? roundDollars(middle - span * 0.62, middle + span * 0.55, span / 5) : [];
  const left = dollars.length ? Math.max(...dollars.map(({ label }) => label.length)) * 7.6 + 10 : 0;
  const x = (time: number) =>
    left + ((time - first.time) / Math.max(1, last.time - first.time)) * (width - left - RIGHT);
  const y = (dollars: number) =>
    TOP + (0.5 - (dollars - middle) / span) * (HEIGHT - TOP - BOTTOM[moments ? 'axes' : 'bare']);

  // Money arrives in one go, so it is drawn as a step in both lines.
  const line = (read: (point: GrowthPoint) => number) =>
    points
      .map((point, i) => {
        const step = i > 0 && point.putIn !== points[i - 1]!.putIn;
        return `${step ? `H${x(point.time)}` : ''}${i ? 'L' : 'M'}${x(point.time)} ${y(read(point))}`;
      })
      .join('');
  const worth = line(({ value }) => value);
  const shown = points[chosen ?? points.length - 1] ?? last;

  const named = (moments ?? []).reduceRight<Moment[]>(
    (kept, moment) => (!kept.length || x(kept[0]!.time) - x(moment.time) >= APART ? [moment, ...kept] : kept),
    [],
  );

  function point(event: PointerEvent) {
    const at = event.clientX - frame.current!.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach(({ time }, i) => {
      if (Math.abs(x(time) - at) < Math.abs(x(points[nearest]!.time) - at)) nearest = i;
    });
    onChoose(nearest);
  }

  function step(event: KeyboardEvent) {
    const from = chosen ?? points.length - 1;
    const jump = Math.max(1, Math.round(points.length / 40));
    const to = { ArrowLeft: from - jump, ArrowRight: from + jump, Home: 0, End: points.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onChoose(Math.max(0, Math.min(points.length - 1, to)));
  }

  return (
    <div
      ref={frame}
      className="chart"
      style={{ height }}
      role="slider"
      tabIndex={0}
      aria-label="What the fund has been worth"
      aria-valuemin={0}
      aria-valuemax={points.length - 1}
      aria-valuenow={chosen ?? points.length - 1}
      aria-valuetext={describe(shown)}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => onChoose(null)}
      onKeyDown={step}
      onBlur={() => onChoose(null)}
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <pattern id={`${id}dots`} width="7" height="7" patternUnits="userSpaceOnUse">
              <circle cx="1.75" cy="1.75" r="1" />
              <circle cx="5.25" cy="5.25" r="1" />
            </pattern>
            <linearGradient id={`${id}fade`} x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
              <stop offset="0.95" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <mask id={`${id}mask`}>
              <rect width={width} height={HEIGHT} fill={`url(#${id}fade)`} />
            </mask>
          </defs>
          <g className="axes">
            {dollars.map(({ amount, label }) => (
              <g key={amount}>
                <line x1={left} x2={width} y1={y(amount)} y2={y(amount)} />
                <text x="0" y={y(amount)} dy="0.35em">
                  {label}
                </text>
              </g>
            ))}
            {named.map(({ time, label }, i) => (
              <text
                key={time}
                x={i === named.length - 1 ? width : x(time)}
                y={HEIGHT + 20}
                textAnchor={i === named.length - 1 ? 'end' : x(time) - left < 20 ? 'start' : 'middle'}
              >
                {label}
              </text>
            ))}
          </g>
          <g className="lines">
            <path
              d={`${worth}V${HEIGHT}H${left}Z`}
              fill={`url(#${id}dots)`}
              mask={`url(#${id}mask)`}
              className="dots-fill"
            />
            <path className="paid" d={line(({ putIn }) => putIn)} />
            <path className="worth-line" d={worth} />
          </g>
          {chosen !== null && <line className="cursor" x1={x(shown.time)} x2={x(shown.time)} y1="0" y2={HEIGHT} />}
          <circle className="dot" cx={x(shown.time)} cy={y(shown.value)} r="6" />
        </svg>
      )}
    </div>
  );
}

/** Round amounts between two others, about `rough` apart. */
function roundDollars(low: number, high: number, rough: number) {
  const power = 10 ** Math.floor(Math.log10(rough));
  const size = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const start = Math.max(0, Math.ceil(low / size));
  return Array.from({ length: Math.max(0, Math.floor(high / size) - start + 1) }, (_, i) => {
    const amount = (start + i) * size;
    return { amount, label: size < 1 ? `$${amount.toFixed(2)}` : formatWhole(amount) };
  });
}
