import type { KeyboardEvent } from 'react';
import type { GrowthPoint } from '../lib/growth.ts';
import { formatShort, formatWhole } from '../lib/money.ts';

interface YearBarsProps {
  /** One a birthday, the last being the day the fund opens. */
  points: (GrowthPoint & { label: string })[];
  chosen: number;
  onChoose: (index: number | null) => void;
}

/** One bar a year, split into what the family puts in and what that could grow by. */
export function YearBars({ points, chosen, onChoose }: YearBarsProps) {
  const ticks = roundTicks(Math.max(...points.map(({ value }) => value)));
  const top = ticks.at(-1)!;
  const shown = points[chosen]!;

  function step(event: KeyboardEvent) {
    const to = { ArrowLeft: chosen - 1, ArrowRight: chosen + 1, Home: 0, End: points.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onChoose(Math.max(0, Math.min(points.length - 1, to)));
  }

  return (
    <div
      className="year-bars"
      role="slider"
      tabIndex={0}
      aria-label="What the fund could be worth each year"
      aria-valuemin={0}
      aria-valuemax={points.length - 1}
      aria-valuenow={chosen}
      aria-valuetext={`${shown.label}: about ${formatWhole(shown.value)}, ${formatWhole(shown.putIn)} of it put in`}
      onKeyDown={step}
      onPointerLeave={() => onChoose(null)}
      onBlur={() => onChoose(null)}
    >
      <div className="plot">
        {ticks.map((tick) => (
          <span key={tick} className="tick" style={{ bottom: `${(tick / top) * 100}%` }}>
            {formatShort(tick)}
          </span>
        ))}
        {points.map(({ time, value, putIn }, index) => {
          // Early on, trading costs can leave a fund a little under what was put in.
          const paid = Math.min(value, putIn);
          return (
            <div
              key={time}
              className={index === chosen ? 'bar chosen' : 'bar'}
              onPointerEnter={() => onChoose(index)}
              onPointerDown={() => onChoose(index)}
            >
              <i className="bar-growth" style={{ height: `${((value - paid) / top) * 100}%` }} />
              <i className="bar-paid" style={{ height: `${(paid / top) * 100}%` }} />
            </div>
          );
        })}
      </div>
      <p className="bar-ends">
        <span>{points[0]!.label}</span>
        <span>{points.at(-1)!.label}</span>
      </p>
    </div>
  );
}

/** Zero and three or four round steps that reach past the tallest bar. */
function roundTicks(most: number): number[] {
  const rough = most / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const size = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  return Array.from({ length: Math.ceil(most / size) + 1 }, (_, i) => i * size);
}
