import type { ReactNode } from 'react';
import { formatDollars, toNumber } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { formatCountdown, formatDate, isDemo } from '../lib/time.ts';
import { stepsFromMarks } from '../lib/trail.ts';
import { useNow } from '../lib/useNow.ts';
import { Lock } from '../ui/Icons.tsx';
import { ageAt, currentYear, isOpen, secondsUntilOpen, yearLabel, type FundView } from './fundView.ts';
import { Trail } from './Trail.tsx';

interface FundHeroProps {
  view: FundView;
  /** What a visitor can do. Hidden once the fund opens, because it takes no more money after that. */
  children: ReactNode;
}

/** Today's value as a plain number, beside the trail of what the family has put in. */
export function FundHero({ view, children }: FundHeroProps) {
  const { fund, record } = view;
  const at = useNow();
  return (
    <section className="fund-hero">
      <div className="fund-figures">
        <h1>{possessive(record.name)} fund</h1>
        {isDemo(fund) && <p className="tag">Sped-up demo: one minute is a year</p>}
        <p className="worth">
          Worth today
          <strong>{formatDollars(fund.value)}</strong>
          <span>{comparedWithPutIn(view, at)}</span>
        </p>
        <OpeningLine view={view} at={at} />
        {!isOpen(fund, at) && children}
      </div>
      <figure className="trail-figure">
        <Trail
          steps={stepsFromMarks(fund.marks, currentYear(fund, at))}
          labelFor={(year) => yearLabel(record, year)}
          handwritten={Boolean(record.name)}
        />
        <figcaption>
          Each footprint is what the family had put in by that birthday. Twice the money covers twice the area.
        </figcaption>
      </figure>
    </section>
  );
}

function comparedWithPutIn({ fund }: FundView, at: number): string {
  const putIn = `${formatDollars(fund.putIn)} put in`;
  if (toNumber(fund.value) === 0) return isOpen(fund, at) ? `${putIn}, and since taken out.` : `${putIn} so far.`;
  const change = toNumber(fund.value) - toNumber(fund.putIn);
  if (Math.abs(change) < 0.01) return `${putIn}.`;
  return `${change > 0 ? 'Up' : 'Down'} ${formatDollars(Math.abs(change).toFixed(2))} on the ${putIn}.`;
}

function OpeningLine({ view, at }: { view: FundView; at: number }) {
  const { fund, record } = view;
  if (isOpen(fund, at)) {
    if (toNumber(fund.value) === 0) return null;
    return (
      <p>
        <b>{record.name || 'This fund'} is old enough.</b> A parent can open it now.
      </p>
    );
  }
  const age = ageAt(view, fund.unlock);
  const when = isDemo(fund) ? `in ${formatCountdown(secondsUntilOpen(fund, at))}` : `on ${formatDate(fund.unlock)}`;
  return (
    <p className="locked">
      <Lock /> Opens {when}
      {age !== null && `, when ${record.name || 'the child'} turns ${age}`}
    </p>
  );
}
