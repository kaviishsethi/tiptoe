import { useId, type KeyboardEvent, type PointerEvent } from 'react';
import type { GrowthPoint } from '../lib/growth.ts';
import { useWidth } from '../lib/useWidth.ts';

const HEIGHT = 250;
const TOP = 16;
/** The fill needs somewhere to fade under the lowest point. */
const BOTTOM = 64;
/** Room for the dot at today's end of the line. */
const RIGHT = 9;

interface GrowthChartProps {
  points: GrowthPoint[];
  /** Index of the point being looked at, or null. */
  chosen: number | null;
  onChoose: (index: number | null) => void;
  /** The chosen point in words, for people who can't see the line. */
  describe: (point: GrowthPoint) => string;
}

/** What the fund was worth, against what was put in. Drag, hover or use the arrow keys to read any moment. */
export function GrowthChart({ points, chosen, onChoose, describe }: GrowthChartProps) {
  const [frame, width] = useWidth<HTMLDivElement>();
  const id = useId();

  const first = points[0]!;
  const last = points.at(-1)!;
  const values = points.flatMap(({ value, putIn }) => [value, putIn]);
  const high = Math.max(...values);
  // A nearly flat line stays nearly flat, instead of filling the frame with pennies.
  const span = Math.max(high - Math.min(...values), high * 0.04, 1);
  const middle = (high + Math.min(...values)) / 2;
  const x = (time: number) => ((time - first.time) / Math.max(1, last.time - first.time)) * (width - RIGHT);
  const y = (dollars: number) => TOP + (0.5 - (dollars - middle) / span) * (HEIGHT - TOP - BOTTOM);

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
      style={{ height: HEIGHT }}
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
        <svg width={width} height={HEIGHT} aria-hidden="true">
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
          <g className="lines">
            <path d={`${worth}V${HEIGHT}H0Z`} fill={`url(#${id}dots)`} mask={`url(#${id}mask)`} className="dots-fill" />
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
