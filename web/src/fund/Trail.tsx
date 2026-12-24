import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatDollars } from '../lib/money.ts';
import { layoutTrail, type Step } from '../lib/trail.ts';
import { PrintMark } from '../ui/Print.tsx';

const NAME_SIZE = 28;
const LINE = 20;
/** Past this many prints, phones get a taller trail so the prints stay readable. */
const LONG_TRAIL = 8;

interface TrailProps {
  steps: Step[];
  /** What to write beside a print, such as "Mia, 4". */
  labelFor: (year: number) => string;
  /** Labels with a child's name are the family's words, so they get the family's handwriting. */
  handwritten: boolean;
}

/** The chart: each print's area is the total the family had put in by that birthday. */
export function Trail({ steps, labelFor, handwritten }: TrailProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [firstLook] = useState(() => new Map(steps.map((step, index) => [`${step.year}:${step.total}`, index])));

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      // A collapsed frame would drop the prints and make them all land again.
      if (width > 0) setSize({ width, height });
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const longest = Math.max(0, ...steps.map(({ year }) => labelFor(year).length));
  const prints = useMemo(
    () =>
      layoutTrail(steps, size.width, size.height, {
        width: Math.max(longest * (handwritten ? 11 : 9), 62),
        height: NAME_SIZE + LINE,
      }),
    [steps, size, longest, handwritten],
  );

  const summary = steps.map(({ year, total }) => `${labelFor(year)}: ${formatDollars(total)} put in`).join('. ');

  return (
    <div className={steps.length > LONG_TRAIL ? 'trail long' : 'trail'} ref={frame}>
      {steps.length === 0 ? (
        <EmptyTrail />
      ) : (
        <svg width={size.width} height={size.height} role="img" aria-label={`Footprints, one a year. ${summary}.`}>
          {prints.map((print, index) => {
            const step = steps[index]!;
            // A new year or new money changes the key, so that print alone lands again.
            const key = `${step.year}:${step.total}`;
            return (
              <g key={key} className="step" style={{ '--i': firstLook.get(key) ?? 0 }}>
                <PrintMark {...print} />
                {print.label && (
                  <text x={print.label.x + print.label.width / 2} y={print.label.y + NAME_SIZE - 6} textAnchor="middle">
                    <tspan className={handwritten ? 'hand' : 'plain'}>{labelFor(step.year)}</tspan>
                    <tspan className="money" x={print.label.x + print.label.width / 2} dy={LINE}>
                      {formatDollars(step.total)}
                    </tspan>
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

function EmptyTrail() {
  return (
    <div className="trail-empty">
      <svg viewBox="0 0 104 100" aria-hidden="true">
        <PrintMark x={52} y={50} size={100} turn={12} left />
      </svg>
      <p>The first print lands when the first money goes in.</p>
    </div>
  );
}
