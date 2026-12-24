import { worstYear, type Stage } from '@tiptoe/sdk';
import { formatDollars } from '../lib/money.ts';

const EXAMPLE = 1000;

/** What history's worst year did to this mix. A fact from the record, worked out by code. */
export function BadYear({ stage }: { stage: Stage }) {
  const { year, fall } = worstYear(stage);
  const percent = Math.round(fall);
  return (
    <p className="bad-year">
      {percent > 0 ? (
        <>
          <b>
            In {year}, its worst year since 1928, this mix fell about {percent}%.
          </b>{' '}
          {formatDollars(EXAMPLE)} became about {formatDollars((EXAMPLE * (100 - percent)) / 100)}. A year like that can
          come again.
        </>
      ) : (
        <>
          <b>This mix has not had a losing year since 1928.</b> That does not mean it never will.
        </>
      )}
    </p>
  );
}
