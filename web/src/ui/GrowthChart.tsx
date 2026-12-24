import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { GrowthPoint } from '../lib/growth.ts';
import { formatWhole } from '../lib/money.ts';

const HEIGHT = 340;
const TOP = 14;
const BOTTOM = 34;
const LEFT = 62;
const RIGHT = 10;

interface GrowthChartProps {
  points: GrowthPoint[];
  /** Index of the point being looked at, or null. */
  chosen: number | null;
  onChoose: (index: number | null) => void;
  /** How to write a moment under the line. */
  label: (point: GrowthPoint) => string;
  /** The chosen point in words, for people who can't see the line. */
  describe: (point: GrowthPoint) => string;
  /** Not yet happened, so money goes in month by month instead of in steps. */
  estimate: boolean;
}

/** What the fund is worth against what was put in. Drag, hover or use the arrow keys to read any moment. */
export function GrowthChart({ points, chosen, onChoose, label, describe, estimate }: GrowthChartProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      // Browsers can report a passing zero, which would drop the line and draw it all again.
      if (entry!.contentRect.width > 0) setWidth(entry!.contentRect.width);
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const first = points[0]!;
  const last = points.at(-1)!;
  const ticks = niceTicks(points.flatMap(({ value, putIn }) => [value, putIn]));
  const [low, high] = [ticks[0]!, ticks.at(-1)!];
  const x = (time: number) =>
    LEFT + ((time - first.time) / Math.max(1, last.time - first.time)) * (width - LEFT - RIGHT);
  const y = (dollars: number) => TOP + ((high - dollars) / (high - low)) * (HEIGHT - TOP - BOTTOM);
  const floor = HEIGHT - BOTTOM;

  // Money arrives in one go, so in the past it is drawn as a step in both lines.
  const line = (read: (point: GrowthPoint) => number) =>
    points
      .map((point, i) => {
        const step = i > 0 && !estimate && point.putIn !== points[i - 1]!.putIn;
        return `${step ? `H${x(point.time)}` : ''}${i ? 'L' : 'M'}${x(point.time)} ${y(read(point))}`;
      })
      .join('');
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
      role="slider"
      tabIndex={0}
      aria-label={estimate ? 'What the fund could be worth' : 'What the fund has been worth'}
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
          {ticks.map((tick) => (
            <g key={tick} className="tick">
              <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
              <text x={LEFT - 10} y={y(tick) + 5} textAnchor="end">
                {formatWhole(tick)}
              </text>
            </g>
          ))}
          <g className="lines">
            <path className="paid" d={line(({ putIn }) => putIn)} />
            <path className="worth-line" d={line(({ value }) => value)} />
          </g>
          {chosen !== null && <line className="cursor" x1={x(shown.time)} x2={x(shown.time)} y1={TOP} y2={floor} />}
          <circle className="dot" cx={x(shown.time)} cy={y(shown.value)} r="6.5" />
          <text className="when" x={LEFT} y={HEIGHT - 8}>
            {label(first)}
          </text>
          <text className="when" x={width - RIGHT} y={HEIGHT - 8} textAnchor="end">
            {label(last)}
          </text>
        </svg>
      )}
    </div>
  );
}

/** Three to five round numbers that hold every value. */
function niceTicks(values: number[]): number[] {
  let low = Math.min(...values);
  let high = Math.max(...values);
  // A flat line sits in the middle, instead of filling the frame with pennies.
  const least = Math.max(high * 0.04, 1);
  if (high - low < least) {
    low -= (least - (high - low)) / 2;
    high = low + least;
  }
  const rough = (high - low) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const size = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const ticks: number[] = [];
  for (let n = Math.floor(low / size); n * size < high + size; n++) ticks.push(n * size);
  return ticks;
}
