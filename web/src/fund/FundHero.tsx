import type { ReactNode } from 'react';
import { growthLine } from '../lib/growth.ts';
import { formatDollars, formatWhole, toNumber } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { formatCountdown, formatDate, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { Lock } from '../ui/Icons.tsx';
import { ageAt, isOpen, secondsUntilOpen, type FundView } from './fundView.ts';
import { Growth, type Reading } from './Growth.tsx';

interface FundHeroProps {
  view: FundView;
  /** What a visitor can do. Hidden once the fund opens, because it takes no more money after that. */
  children: ReactNode;
}

/** One big figure and the line it came from. Pointing at the line changes the figure. */
export function FundHero({ view, children }: FundHeroProps) {
  const { fund, record } = view;
  const at = useNow();
  return (
    <Growth view={view} at={at}>
      {(reading) => (
        <>
          <h1>{possessive(record.name)} fund</h1>
          {isDemo(fund) && <p className="tag">Sped-up demo: one minute is a year</p>}
          {reading ? <PointedAt reading={reading} /> : <Today view={view} at={at} />}
          <OpeningLine view={view} at={at} />
          {!isOpen(fund, at) && children}
        </>
      )}
    </Growth>
  );
}

function PointedAt({ reading: { point, when, estimate } }: { reading: Reading }) {
  return (
    <p className="worth">
      {estimate ? `Could be worth ${when}` : `Worth ${when}`}
      <strong>{estimate ? formatWhole(point.value) : formatDollars(point.value.toFixed(2))}</strong>
      <span>{estimate ? `An estimate, with ${formatWhole(point.putIn)} put in.` : growthLine(point)}</span>
    </p>
  );
}

function Today({ view: { fund }, at }: { view: FundView; at: number }) {
  const point = { time: at, value: toNumber(fund.value), putIn: toNumber(fund.putIn) };
  const empty = isOpen(fund, at) ? 'put in, and since taken out.' : 'put in so far.';
  return (
    <p className="worth">
      Worth today
      <strong>{formatDollars(fund.value)}</strong>
      <span>{point.value === 0 ? `${formatDollars(fund.putIn)} ${empty}` : growthLine(point)}</span>
    </p>
  );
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
