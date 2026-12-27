import { outlook } from '@tiptoe/sdk';
import { useMemo, useState } from 'react';
import { futurePoints } from '../lib/growth.ts';
import { formatDollars, formatWhole, toNumber } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { formatDate } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { Segments } from '../ui/Segments.tsx';
import { YearBars } from '../ui/YearBars.tsx';
import { AddMoney } from './AddMoney.tsx';
import { Balance } from './Balance.tsx';
import { ageAt, isOpen, unpricedAssets, type FundView } from './fundView.ts';
import { MonthlyGifts } from './MonthlyGifts.tsx';
import { OpenFund } from './OpenFund.tsx';

const GIFTS = [0, 25, 50, 100, 250];
const USUAL_GIFT = 50;

/** Three of the runs of past years the estimate replays. */
const RUNS = [
  { value: 'worst', text: 'A bad run', rank: 'the worst' },
  { value: 'typical', text: 'A typical run', rank: 'a typical' },
  { value: 'best', text: 'A good run', rank: 'the best' },
] as const;
type Run = (typeof RUNS)[number]['value'];

/** What the fund could come to by the day it opens. Once it has, what it came to. */
export function FutureTab({ view }: { view: FundView }) {
  const { fund, record } = view;
  if (isOpen(fund, useNow())) {
    return (
      <div className="columns">
        <section className="column">
          <h1>This fund has grown up</h1>
          <Balance view={view} />
        </section>
        <aside className="aside">{record.code && <OpenFund view={view} />}</aside>
      </div>
    );
  }
  if (fund.value === null) {
    const missing = unpricedAssets(fund) ?? 'every asset';
    return (
      <div className="columns">
        <section className="column">
          <h1>No estimate right now</h1>
          <p className="lead">
            An estimate starts from what the fund is worth today, and there is no trusted price for {missing} right now.
          </p>
          <Balance view={view} />
        </section>
        <aside className="aside">
          <MonthlyGifts view={view} />
        </aside>
      </div>
    );
  }
  return <Estimate view={view} value={toNumber(fund.value)} />;
}

/** The years ahead from today's value, and what the family could do about them. */
function Estimate({ view, value: worth }: { view: FundView; value: number }) {
  const { fund, record } = view;
  const promised = fund.monthly.reduce((sum, { amount }) => sum + toNumber(amount), 0);
  const [typed, setTyped] = useState<number | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [run, setRun] = useState<Run>('typical');
  const monthly = typed ?? (promised || USUAL_GIFT);

  const from = fund.pricedAt;
  const look = useMemo(() => outlook(fund, from, worth, monthly), [fund, from, worth, monthly]);
  const stretch = look[run];
  const points = useMemo(
    () =>
      futurePoints(fund, from, stretch).map((point, index) => {
        const age = ageAt(view, point.time);
        const label = index === 0 ? 'Today' : age === null ? formatDate(point.time) : `Age ${age}`;
        return { ...point, label };
      }),
    [fund, from, stretch, view.record.age],
  );
  const name = possessive(record.name);

  const last = points.length - 1;
  const index = Math.min(chosen ?? last, last);
  const { value, putIn, label } = points[index]!;
  const when = index === 0 ? 'today' : label.replace('Age', 'at').replace(/^(?=\d)/, 'on ');
  const years = Math.ceil((stretch.points.length - 1) / 12);
  const span = years === 1 ? `${stretch.from}` : `${stretch.from} to ${stretch.from + years - 1}`;
  const length = years === 1 ? 'year' : `${years} years in a row`;
  const grown = value - putIn;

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
              : `An estimate: ${formatWhole(putIn)} put in, ${grown < 0 ? `down ${formatWhole(-grown)}` : `${formatWhole(grown)} growth`}.`}
          </span>
        </p>
        <Segments
          label="Which past years to replay"
          options={RUNS.map(({ value, text }) => ({ value, text }))}
          value={run}
          onChange={(next) => {
            setRun(next);
            setChosen(null);
          }}
        />
        <p className="run-years">
          As if the years ahead went like <b>{span}</b>, {RUNS.find(({ value }) => value === run)!.rank} {length} for
          this plan since 1928.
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
          An estimate, not a promise. It replays what US stocks, treasury bills and gold really did in each of the{' '}
          {look.count} runs of {years === 1 ? 'one year' : `${years} years`} since 1928, with this fund’s plan. The
          years ahead will be different, and prices in the shops will have risen too.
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
