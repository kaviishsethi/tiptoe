import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatDollars } from '../lib/money.ts';
import type { SandPrint } from '../lib/sand.ts';
import { stepsFromMarks } from '../lib/trail.ts';
import { useNow } from '../lib/useNow.ts';
import { PRESS_TIME, press, Sand, type SandFrame } from '../ui/Sand.tsx';
import { currentYear, isOpen, type FundView } from './fundView.ts';

/** Prints land in walking order on arrival, this far apart. */
const PACE = 170;

/** The child's own stretch of sand: one print a birthday, walking towards the day the fund opens. */
export function Shore({ view, children }: { view: FundView; children: ReactNode }) {
  const { fund, record } = view;
  const at = useNow();
  const steps = new Map(stepsFromMarks(fund.marks, currentYear(fund, at)).map(({ year, total }) => [year, total]));
  const most = Math.max(...steps.values());
  const years = Math.max(1, Math.round((fund.unlock - fund.createdAt) / fund.yearLength)) + 1;
  const last = Math.max(0, ...steps.keys());

  const walk = useRef<HTMLDivElement>(null);
  const [, setScrolled] = useState(0);
  /** When each print landed. New money changes the total, so that print lands again, deeper. */
  const landed = useRef(new Map<number, { total: number; at: number }>());

  // On a phone, start at the newest print, not at birth.
  useEffect(() => {
    const frame = walk.current!;
    const cell = frame.scrollWidth / years;
    frame.scrollLeft = (last + 0.5) * cell - frame.clientWidth / 2;
  }, [last, years]);

  function scene({ width, height, time, pointer, still }: SandFrame) {
    const list = walk.current!.firstElementChild!.children;
    const first = (list[0] as HTMLElement).offsetLeft;
    const cell = (list[0] as HTMLElement).offsetWidth;
    // Each foot reaches into the next column, as steps do, but not over the words above or below.
    const biggest = Math.min(cell * 1.45, height * 0.36, 190);
    const line = height * (width > 900 ? 0.66 : 0.64);
    // On a desktop the walk stops short of the card, and prints beyond it haven't been reached yet.
    const frame = walk.current!.clientWidth;
    const edge = frame < width ? frame : Infinity;
    const arriving = landed.current.size === 0;
    const prints: SandPrint[] = Array.from({ length: years }, (_, year) => {
      const total = steps.get(year);
      let landing = landed.current.get(year);
      if (total && landing?.total !== total) {
        landing = { total, at: arriving ? 250 + year * PACE : time };
        landed.current.set(year, landing);
      }
      const left = year % 2 === 0;
      const x = first + (year + 0.5) * cell - walk.current!.scrollLeft;
      const step = landing && !still ? press(time, landing.at) : { depth: total ? 1 : 0.26 };
      return {
        x,
        y: line + (left ? -1 : 1) * biggest * 0.27,
        // Area carries the money, so length goes with the square root.
        size: biggest * (total ? Math.sqrt(total / most) : 0.8),
        turn: left ? 85 : 95,
        left,
        ink: total ? 1 : 0,
        ...step,
        depth: step.depth * Math.min(1, Math.max(0, (edge + 10 - x) / cell)),
      };
    });
    const newest = Math.max(0, ...[...landed.current.values()].map((landing) => landing.at));
    // The day passes as the child grows: dawn at the start, low sun by the time it opens.
    const share = isOpen(fund, at) ? 1 : last / years;
    return {
      prints,
      camera: { x: walk.current!.scrollLeft, y: 0 },
      light: {
        x: pointer?.x ?? width * (-0.05 + 0.5 * share),
        y: pointer?.y ?? -height * 0.35,
        height: height * (width > 900 ? 1 : 0.6),
      },
      hour: 0.05 + 0.6 * share ** 2,
      moving: !still && time < newest + PRESS_TIME,
    };
  }

  // An invite link carries no age, so a guest counts years instead.
  const step = record.age === undefined ? 'year' : 'birthday';

  return (
    <section className="shore" aria-label={`The fund, and a footprint for every ${step}`}>
      <Sand scene={scene} />
      <div className="shore-words">{children}</div>
      {/* Eighteen years don't fit on a phone, so the walk scrolls, and can be reached by keyboard to do it. */}
      <div
        className="walk-frame"
        ref={walk}
        tabIndex={0}
        role="group"
        aria-label="Birthdays, in order"
        onScroll={(event) => setScrolled(event.currentTarget.scrollLeft)}
      >
        <ol className="walk" style={{ '--years': years }}>
          {Array.from({ length: years }, (_, year) => {
            const total = steps.get(year);
            return (
              <li key={year} className={total ? undefined : 'to-come'}>
                <span className="age">{record.age === undefined ? `Year ${year + 1}` : record.age + year}</span>
                <span className="money">{total ? formatDollars(total) : ''}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="shore-note">
        {steps.size > 0
          ? `A footprint for every ${step}, sized by everything the family had put in by then.`
          : 'The first print lands when the first money goes in.'}
      </p>
    </section>
  );
}
