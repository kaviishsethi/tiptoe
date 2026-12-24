import { replayYearOf, returnsIn } from '@tiptoe/sdk';
import { useMemo, useState } from 'react';
import {
  gain,
  growthLine,
  lookBacks,
  pastPoints,
  rangeWords,
  within,
  type GrowthPoint,
  type LookBack,
} from '../lib/growth.ts';
import { formatDollars, formatWhole, toNumber } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { formatDate, formatMoment, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { useRolling } from '../lib/useRolling.ts';
import { GrowthChart } from '../ui/GrowthChart.tsx';
import { Segments } from '../ui/Segments.tsx';
import { ageAt, isOpen, type FundView } from './fundView.ts';

/** What the fund is worth today, large. It counts up when money arrives. */
export function Worth({ view }: { view: FundView }) {
  const { fund, record } = view;
  const at = useNow();
  const today = { time: at, value: toNumber(fund.value), putIn: toNumber(fund.putIn) };
  const rolling = useRolling(today.value);
  return (
    <>
      <h1 className="sr-only">{possessive(record.name)} fund</h1>
      <p className="worth">
        <span className="when">Worth today</span>
        <strong>{formatDollars(rolling.toFixed(2))}</strong>
        {today.value > 0 ? (
          <Change point={today} />
        ) : (
          <span>
            {formatDollars(fund.putIn)} {isOpen(fund, at) ? 'put in, and since taken out.' : 'put in so far.'}
          </span>
        )}
      </p>
    </>
  );
}

function moment(view: FundView, time: number, points: GrowthPoint[]): string {
  if (!isDemo(view.fund)) return formatMoment(time, points);
  const age = ageAt(view, time);
  const year = replayYearOf(view.fund.id, time);
  return `${age === null ? formatDate(time) : `at ${age}`}${year === null ? '' : `, in ${year}`}`;
}

/** How the fund got to what it's worth. Pointing at the line says what it was worth then. */
export function Balance({ view }: { view: FundView }) {
  const { fund, history } = view;
  const [picked, setPicked] = useState<LookBack>('all');
  const [chosen, setChosen] = useState<number | null>(null);

  const past = useMemo(() => pastPoints(fund, history), [fund, history]);
  const ranges = lookBacks(fund, past);
  const range = ranges.includes(picked) ? picked : 'all';
  const points = within(past, range);
  const pointed = chosen === null ? undefined : points[chosen];

  return (
    <section className="balance" aria-labelledby="balance-title">
      <div className="balance-head">
        <h2 id="balance-title">What it has been worth</h2>
        {pointed && (
          <p>
            <b>{formatDollars(pointed.value.toFixed(2))}</b> {moment(view, pointed.time, points)}.{' '}
            <Change point={pointed} />
          </p>
        )}
      </div>
      <Replaying view={view} />
      {points.length > 1 ? (
        <>
          <GrowthChart
            key={range}
            points={points}
            chosen={pointed ? chosen : null}
            onChoose={setChosen}
            describe={({ time, value, putIn }) =>
              `Worth ${formatWhole(value)} ${moment(view, time, points)}, ${formatWhole(putIn)} put in`
            }
          />
          <div className="chart-foot">
            {ranges.length > 1 && (
              <Segments
                label="How far to look back"
                options={ranges.map((value) => ({ value, text: value === 'all' ? 'All' : value }))}
                value={range}
                onChange={(next) => {
                  setPicked(next);
                  setChosen(null);
                }}
              />
            )}
            <p className="key">
              <span className="key-worth">Worth</span>
              <span className="key-paid">Put in</span>
            </p>
          </div>
          {range !== 'all' && <p className="note">{rangeLine(points, range)}</p>}
          {replayYearOf(fund.id, 0) === null && (
            <p className="note">
              Test stock prices are made up. They swing 5% either way every half hour and go nowhere over time.
            </p>
          )}
        </>
      ) : (
        <p className="chart-empty">
          {toNumber(fund.putIn) ? 'The line starts in a moment.' : 'The line starts when the first money goes in.'}
        </p>
      )}
    </section>
  );
}

const moved = (percent: number) =>
  Math.abs(percent) < 0.05 ? 'stood still' : `${percent > 0 ? 'rose' : 'fell'} ${Math.abs(percent).toFixed(1)}%`;

/** A demo fund's prices replay real years, one a minute. This says which, and what happened in it. */
function Replaying({ view: { fund } }: { view: FundView }) {
  const at = useNow();
  const first = replayYearOf(fund.id, fund.createdAt);
  if (first === null) return null;
  if (isOpen(fund, at)) {
    return (
      <p className="replaying">
        This demo lived through <b>{first}</b> to <b>{replayYearOf(fund.id, fund.unlock - 1)}</b>, a year a minute.
        {toNumber(fund.value) > 0 && ' The money is still in it, so what it’s worth has kept moving since.'}
      </p>
    );
  }
  const year = replayYearOf(fund.id, at)!;
  const { stocks, bills, gold } = returnsIn(year);
  return (
    <p className="replaying">
      <b>It is {year} in this demo.</b> Prices replay what really happened, one year a minute. In {year} stocks{' '}
      {moved(stocks)}, treasury bills {moved(bills)} and gold {moved(gold)}. Inside a year the path is smoothed.
    </p>
  );
}

/** Green when it is up. A fall is said in words, never in red. */
function Change({ point }: { point: GrowthPoint }) {
  return <span className={gain(null, point) >= 0.01 ? 'change up' : 'change'}>{growthLine(point)}</span>;
}

function rangeLine(points: GrowthPoint[], range: LookBack): string {
  const change = gain(points[0]!, points.at(-1)!);
  if (Math.abs(change) < 0.01) return `No change ${rangeWords(range)}.`;
  const amount = formatDollars(Math.abs(change).toFixed(2));
  return `${change > 0 ? 'Up' : 'Down'} ${amount} ${rangeWords(range)}, not counting money added.`;
}
