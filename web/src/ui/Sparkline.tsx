import type { GrowthPoint } from '../lib/growth.ts';

/** Fewer points than this make a slope, not a shape. */
const ENOUGH = 5;

/** The shape of a fund's value, without numbers: they are beside it. */
export function Sparkline({ points }: { points: GrowthPoint[] }) {
  if (points.length < ENOUGH) return null;
  const [first, last] = [points[0]!, points.at(-1)!];
  const values = points.map(({ value }) => value);
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  const line = points
    .map(({ time, value, putIn }, i) => {
      const x = ((time - first.time) / Math.max(1, last.time - first.time)) * 180;
      const y = span ? 48 - ((value - low) / span) * 44 : 26;
      // Money arrives in one go, so it is a step.
      const step = i > 0 && putIn !== points[i - 1]!.putIn;
      return `${step ? `H${x.toFixed(1)}` : ''}${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join('');
  return (
    <svg className="spark" viewBox="0 0 180 52" preserveAspectRatio="none" aria-hidden="true">
      <path d={line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
