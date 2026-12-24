import { GROWTH } from '@tiptoe/sdk';
import { useMemo, useState, type ReactNode } from 'react';
import {
  futurePoints,
  gain,
  lookBacks,
  pastPoints,
  rangeWords,
  within,
  type GrowthPoint,
  type LookBack,
} from '../lib/growth.ts';
import { formatDollars, formatWhole, toNumber } from '../lib/money.ts';
import { formatDate, formatMoment, isDemo } from '../lib/time.ts';
import { GrowthChart } from '../ui/GrowthChart.tsx';
import { ageAt, isOpen, type FundView } from './fundView.ts';

/** The moment someone is pointing at. */
export interface Reading {
  point: GrowthPoint;
  when: string;
  estimate: boolean;
}

interface GrowthProps {
  view: FundView;
  at: number;
  /** Draws the figures for the moment being looked at, or null for today. */
  children: (reading: Reading | null) => ReactNode;
}

type Range = LookBack | 'ahead';
const GIFTS = [0, 25, 50, 100, 250];
const USUAL_GIFT = 50;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** How the fund has done, and what it could come to by the day it opens. */
export function Growth({ view, at, children }: GrowthProps) {
  const { fund, history } = view;
  const [picked, setPicked] = useState<Range>('all');
  const [chosen, setChosen] = useState<number | null>(null);
  const promised = fund.monthly.reduce((sum, { amount }) => sum + toNumber(amount), 0);
  const [typed, setTyped] = useState<number | null>(null);
  const monthly = typed ?? (promised || USUAL_GIFT);

  const past = useMemo(() => pastPoints(fund, history), [fund, history]);
  const canLookAhead = !isOpen(fund, at);
  const ranges: Range[] = [...lookBacks(fund, past), ...(canLookAhead ? (['ahead'] as const) : [])];
  const range = ranges.includes(picked) ? picked : 'all';
  const ahead = range === 'ahead';
  const future = useMemo(
    () => (ahead ? futurePoints(fund, fund.holdings[0]!.priceTime, monthly) : []),
    [ahead, fund, monthly],
  );
  const points = range === 'ahead' ? future : within(past, range);

  const opening = ageAt(view, fund.unlock);
  const age = (time: number) => {
    const years = ageAt(view, time);
    return years === null ? formatDate(time) : `at ${years}`;
  };
  const moment = (time: number) => (isDemo(fund) || ahead ? age(time) : formatMoment(time, points));
  // Looking ahead with nothing pointed at means looking at the opening day.
  const index = chosen !== null && chosen < points.length ? chosen : null;
  const point = index === null ? (ahead ? points.at(-1) : undefined) : points[index];
  const reading = point && { point, when: moment(point.time), estimate: ahead };
  const name = (id: Range) => {
    if (id === 'ahead') return opening === null ? 'To opening day' : `To ${opening}`;
    return id === 'all' ? 'So far' : id;
  };

  return (
    <section className="fund-hero">
      <div className="fund-figures">{children(reading ?? null)}</div>
      <div className="growth">
        <div className="growth-head">
          {ranges.length > 1 && (
            <div className="ranges" role="group" aria-label="How far to look">
              {ranges.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === range}
                  onClick={() => {
                    setPicked(id);
                    setChosen(null);
                  }}
                >
                  {name(id)}
                </button>
              ))}
            </div>
          )}
          <p className="key">
            <span className="key-worth">{ahead ? 'Could be worth' : 'Worth'}</span>
            <span className="key-paid">Put in</span>
          </p>
        </div>
        {points.length > 1 ? (
          <GrowthChart
            key={range}
            points={points}
            chosen={index}
            onChoose={setChosen}
            label={({ time }) => (time === past.at(-1)?.time ? 'Now' : sentence(moment(time)))}
            describe={({ time, value, putIn }) =>
              `${sentence(moment(time))}: ${ahead ? 'could be worth ' : 'worth '}${formatWhole(value)}, ${formatWhole(putIn)} put in`
            }
            estimate={ahead}
          />
        ) : (
          <p className="chart-empty">
            {toNumber(fund.putIn) ? 'The line starts in a moment.' : 'The line starts when the first money goes in.'}
          </p>
        )}
        {ahead ? (
          <Ahead
            monthly={monthly}
            amounts={[...new Set([...GIFTS, promised])].sort((a, b) => a - b)}
            onMonthly={setTyped}
            demo={isDemo(fund)}
          />
        ) : (
          points.length > 1 && (
            <>
              {range !== 'all' && <p>{rangeLine(points, range)}</p>}
              <p className="note">
                On the test network the stock price is made up. It swings 5% either way every half hour and goes nowhere
                over time.
              </p>
            </>
          )
        )}
      </div>
    </section>
  );
}

interface AheadProps {
  monthly: number;
  amounts: number[];
  onMonthly: (amount: number) => void;
  demo: boolean;
}

function Ahead({ monthly, amounts, onMonthly, demo }: AheadProps) {
  return (
    <div className="ahead">
      <p id="adds">If the family adds each month</p>
      <div className="ranges" role="group" aria-labelledby="adds">
        {amounts.map((amount) => (
          <button key={amount} type="button" aria-pressed={amount === monthly} onClick={() => onMonthly(amount)}>
            {formatDollars(amount)}
          </button>
        ))}
      </div>
      <p className="note">
        An estimate, not a promise. It assumes stocks grow {percent(GROWTH.stocks)} a year, and bills and gold{' '}
        {percent(GROWTH.bills)}. That is less than their long-run averages, but any year can be worse.
        {demo && ' It uses real years; the demo’s minutes are too short to grow like this.'}
      </p>
    </div>
  );
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function rangeLine(points: GrowthPoint[], range: LookBack): string {
  const change = gain(points[0]!, points.at(-1)!);
  if (Math.abs(change) < 0.01) return `No change ${rangeWords(range)}.`;
  const amount = formatDollars(Math.abs(change).toFixed(2));
  return `${change > 0 ? 'Up' : 'Down'} ${amount} ${rangeWords(range)}, not counting money added.`;
}
