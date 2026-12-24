import { useState } from 'react';
import { growthLine, type GrowthPoint } from '../lib/growth.ts';
import { formatDollars, formatWhole } from '../lib/money.ts';
import { YEAR } from '../lib/time.ts';
import { GrowthChart } from '../ui/GrowthChart.tsx';
import { Down, Lock } from '../ui/Icons.tsx';

const WEEKS = 208;

/** Four made-up years of $15 a week and a few birthdays, with markets that wander. */
const EXAMPLE = Array.from({ length: WEEKS + 1 }).reduce<GrowthPoint[]>((points, _, week) => {
  const before = points.at(-1);
  const gift = week === 0 ? 500 : 15 + (week % 52 === 0 ? 150 : 0);
  const swing = [0.19, 0.53, 1.31, 2.17].reduce((sum, pace) => sum + Math.sin(week * pace + pace * 9), 0);
  points.push({
    time: week * (YEAR / 52),
    putIn: (before?.putIn ?? 0) + gift,
    value: (before?.value ?? 0) * (1.0014 + 0.0055 * swing) + gift,
  });
  return points;
}, []);

/** The app's first screen with made-up figures. The line works, as it does in the app. */
export function Preview() {
  const [chosen, setChosen] = useState<number | null>(null);
  const point = EXAMPLE[chosen ?? WEEKS]!;
  const age = 4 + Math.floor(point.time / YEAR);
  return (
    <figure className="preview">
      <div className="phone">
        <p className="switcher" aria-hidden="true">
          Mia <Down />
        </p>
        <p className="worth">
          <span className="when">{chosen === null ? 'Worth today' : `Worth at ${age}`}</span>
          <strong>{formatDollars(point.value.toFixed(2))}</strong>
          <span className={point.value >= point.putIn ? 'change up' : 'change'}>{growthLine(point)}</span>
        </p>
        <GrowthChart
          points={EXAMPLE}
          chosen={chosen}
          onChoose={setChosen}
          describe={({ value, putIn }) => `Worth ${formatWhole(value)}, ${formatWhole(putIn)} put in`}
        />
        <p className="locked">
          <Lock /> Opens when Mia turns 18
        </p>
      </div>
      <figcaption>Example figures</figcaption>
    </figure>
  );
}
