import { useEffect, useRef, useState } from 'react';
import { formatDollars } from '../lib/money.ts';
import { stepsFromMarks } from '../lib/trail.ts';
import { useNow } from '../lib/useNow.ts';
import { PrintMark } from '../ui/Print.tsx';
import { currentYear, type FundView } from './fundView.ts';

/** The chart of what the family put in: one print a birthday, walking towards the day the fund opens. */
export function Trail({ view }: { view: FundView }) {
  const { fund, record } = view;
  const at = useNow();
  const steps = new Map(stepsFromMarks(fund.marks, currentYear(fund, at)).map(({ year, total }) => [year, total]));
  const most = Math.max(...steps.values());
  const years = Math.max(1, Math.round((fund.unlock - fund.createdAt) / fund.yearLength)) + 1;
  const walked = steps.size > 0;
  const last = Math.max(...steps.keys());
  // Prints land in walking order on arrival. One that lands later doesn't wait its turn.
  const [onArrival] = useState(() => new Map([...steps].map(([year, total], order) => [`${year}:${total}`, order])));

  // On a phone, start at the newest print, not at birth.
  const newest = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const walk = newest.current?.closest('.walk-frame');
    if (walk) walk.scrollLeft = newest.current!.offsetLeft - walk.clientWidth / 2;
  }, [steps.size]);

  return (
    <section className="trail" aria-labelledby="trail-title">
      <h2 id="trail-title">A footprint for every birthday</h2>
      <p>
        {walked
          ? 'Each one is everything the family had put in by then. Twice the money covers twice the area.'
          : 'The first print lands when the first money goes in.'}
      </p>
      {/* Eighteen years don't fit on a phone, so the walk scrolls, and can be reached by keyboard to do it. */}
      <div className="walk-frame" tabIndex={0} role="group" aria-label="Birthdays, in order">
        <ol className="walk" style={{ '--years': years }}>
          {Array.from({ length: years }, (_, year) => {
            const total = steps.get(year);
            // Area carries the money, so length goes with the square root.
            const size = total ? Math.sqrt(total / most) : 1;
            const key = `${year}:${total ?? ''}`;
            return (
              // New money changes the key, so that print alone lands again.
              <li key={key} ref={year === last ? newest : undefined} className={total ? undefined : 'to-come'}>
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <g className={total ? 'step' : undefined} style={{ '--i': onArrival.get(key) ?? 0 }}>
                    <PrintMark x={50} y={50} size={size * 100} turn={year % 2 ? 94 : 86} left={year % 2 === 0} />
                  </g>
                </svg>
                <span className="age">{record.age === undefined ? `Year ${year + 1}` : record.age + year}</span>
                <span className="money">{total ? formatDollars(total) : ''}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
