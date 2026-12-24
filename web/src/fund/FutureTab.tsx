import { GROWTH } from '@tiptoe/sdk';
import { useMemo, useState } from 'react';
import { futurePoints } from '../lib/growth.ts';
import { formatDollars, formatWhole, toNumber } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { formatDate, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { Segments } from '../ui/Segments.tsx';
import { YearBars } from '../ui/YearBars.tsx';
import { AddMoney } from './AddMoney.tsx';
import { ageAt, isOpen, type FundView } from './fundView.ts';
import { MonthlyGifts } from './MonthlyGifts.tsx';

const GIFTS = [0, 25, 50, 100, 250];
const USUAL_GIFT = 50;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** What the fund could come to by the day it opens, and what the family could do about it. */
export function FutureTab({ view }: { view: FundView }) {
  const { fund, record } = view;
  const promised = fund.monthly.reduce((sum, { amount }) => sum + toNumber(amount), 0);
  const [typed, setTyped] = useState<number | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const monthly = typed ?? (promised || USUAL_GIFT);

  const from = fund.holdings[0]!.priceTime;
  const points = useMemo(
    () =>
      futurePoints(fund, from, monthly).map((point, index) => {
        const age = ageAt(view, point.time);
        const label = index === 0 ? 'Today' : age === null ? formatDate(point.time) : `Age ${age}`;
        return { ...point, label };
      }),
    [fund, from, monthly, view.record.age],
  );
  const name = possessive(record.name);

  if (isOpen(fund, useNow())) {
    return (
      <section className="narrow">
        <h1>This fund has grown up</h1>
        <p>It has reached its opening day, so there is nothing left to estimate.</p>
      </section>
    );
  }

  const last = points.length - 1;
  const index = Math.min(chosen ?? last, last);
  const { value, putIn, label } = points[index]!;
  const when = index === 0 ? 'today' : label.replace('Age', 'at').replace(/^(?=\d)/, 'on ');

  return (
    <div className="columns">
      <section className="column" aria-labelledby="future-title">
        <h1 id="future-title" className="sr-only">
          What {name.replace('This', 'this')} fund could be worth
        </h1>
        <p className="worth">
          <span className="when">{index === 0 ? 'Worth today' : `${name} fund, ${when}`}</span>
          <strong>{formatWhole(value)}</strong>
          <span>
            {index === 0
              ? `${formatWhole(putIn)} put in so far.`
              : `An estimate: ${formatWhole(putIn)} put in, ${formatWhole(Math.max(0, value - putIn))} growth.`}
          </span>
        </p>
        <YearBars points={points} chosen={index} onChoose={setChosen} />
        <p className="key">
          <span className="key-growth">Growth</span>
          <span className="key-in">Put in</span>
        </p>
      </section>
      <aside className="aside">
        <section className="card">
          <h2>If the family adds each month</h2>
          <Segments
            label="Added each month"
            options={[...new Set([...GIFTS, promised])]
              .sort((a, b) => a - b)
              .map((amount) => ({ value: amount, text: formatDollars(amount) }))}
            value={monthly}
            onChange={(amount) => {
              setTyped(amount);
              setChosen(null);
            }}
          />
          {monthly > 0 && (
            <button type="button" className="button" onClick={() => setAdding(true)}>
              Set up {formatDollars(monthly)} a month
            </button>
          )}
        </section>
        <MonthlyGifts view={view} />
        <p className="note">
          An estimate, not a promise. It assumes stocks grow {percent(GROWTH.stocks)} a year, and bills and gold{' '}
          {percent(GROWTH.bills)}. That is less than their long-run averages, but any year can be worse.
          {isDemo(fund) && ' It uses real years; the demo’s minutes are too short to grow like this.'}
        </p>
      </aside>
      <AddMoney
        key={monthly}
        view={view}
        first={{ amount: monthly || USUAL_GIFT, monthly: true }}
        open={adding}
        onOpenChange={setAdding}
      />
    </div>
  );
}
