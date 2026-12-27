import { replayYearOf, returnsIn } from '@tiptoe/sdk';
import { useMemo, useState } from 'react';
import { Link } from 'wouter';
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
import { evenMoments, formatDate, formatMoment, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { useRolling } from '../lib/useRolling.ts';
import { GrowthChart, type Moment } from '../ui/GrowthChart.tsx';
import { Segments } from '../ui/Segments.tsx';
import { ageAt, hasMoney, isOpen, unpricedAssets, type FundView } from './fundView.ts';

function moment(view: FundView, time: number, points: GrowthPoint[]): string {
  if (!isDemo(view.fund)) return formatMoment(time, points);
  const age = ageAt(view, time);
  const year = replayYearOf(view.fund.id, time);
  return `${age === null ? formatDate(time) : `at ${age}`}${year === null ? '' : `, in ${year}`}`;
}

/** What to name along the bottom of the chart: birthdays in a demo, where the clock means nothing, and times in a real one. */
function moments(view: FundView, points: GrowthPoint[], grown: boolean): Moment[] {
  const { fund } = view;
  if (!isDemo(fund)) return evenMoments(points, fund.value === null ? 'Last known' : 'Now');
  const [first, last] = [points[0]!.time, points.at(-1)!.time];
  const years = Math.round((fund.unlock - fund.createdAt) / fund.yearLength);
  const birthdays = Array.from({ length: years + 1 }, (_, year) => {
    const time = fund.createdAt + year * fund.yearLength;
    const age = ageAt(view, time);
    // The first money lands a little after the fund is made.
    return { time: Math.max(first, time), label: age === null ? `Year ${year + 1}` : `Age ${age}` };
  });
  if (grown) return birthdays.map(({ time, label }) => ({ time: Math.min(last, time), label }));
  return [...birthdays.filter(({ time }) => time < last), { time: last, label: 'Now' }];
}

/** What the fund is worth, large, and the line that got it there. Pointing at the line says what it was worth then. */
export function Balance({ view }: { view: FundView }) {
  const { fund, history } = view;
  const at = useNow();
  const [picked, setPicked] = useState<LookBack>('all');
  const [chosen, setChosen] = useState<number | null>(null);

  // A demo's prices run on after its day, a year a minute, whether or not anyone is watching. Its line ends on the day.
  const grown = isDemo(fund) && isOpen(fund, at);
  const past = useMemo(() => {
    const all = pastPoints(fund, history);
    return grown ? all.filter(({ time }) => time <= fund.unlock) : all;
  }, [fund, history, grown]);
  const ranges = lookBacks(fund, past);
  const range = ranges.includes(picked) ? picked : 'all';
  const points = within(past, range);
  const pointed = chosen === null ? undefined : points[chosen];
  // While something in it has no price, what was put in is the one figure that is certain.
  const today = fund.value !== null && { time: at, value: toNumber(fund.value), putIn: toNumber(fund.putIn) };
  const missing = unpricedAssets(fund);
  const withdrawn = isOpen(fund, at) && today !== false && today.value === 0;
  const rolling = useRolling(toNumber(fund.value ?? fund.putIn), withdrawn);

  return (
    <section className="balance" aria-label="What it’s worth">
      <p className="worth">
        <span className="when">
          {pointed ? `Worth ${moment(view, pointed.time, points)}` : today ? 'Worth today' : 'Put in so far'}
        </span>
        <strong>{formatDollars((pointed?.value ?? rolling).toFixed(2))}</strong>
        {pointed ? (
          <Change point={pointed} />
        ) : !today ? (
          <span>What it’s worth will be back once there is a trusted price for {missing ?? 'every asset'}.</span>
        ) : today.value > 0 ? (
          <Change point={today} />
        ) : (
          <span>
            {formatDollars(fund.putIn)} {isOpen(fund, at) ? 'put in, and since taken out.' : 'put in so far.'}
          </span>
        )}
      </p>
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
            moments={moments(view, points, grown)}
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
        </>
      ) : (
        <div className="chart-empty">
          <p>
            {fund.value === null
              ? `The line starts once there is a trusted price for ${missing ?? 'every asset'}.`
              : toNumber(fund.putIn)
                ? 'The line starts in a moment.'
                : 'The line starts when the first money goes in.'}
          </p>
          {today && !isOpen(fund, at) && (
            <Link href={`/fund/${encodeURIComponent(fund.id)}/future`} className="text-link">
              See what it could grow to
            </Link>
          )}
        </div>
      )}
      {toNumber(fund.putIn) > 0 && <Prices view={view} />}
    </section>
  );
}

const moved = (percent: number) =>
  Math.abs(percent) < 0.05 ? 'stood still' : `${percent > 0 ? 'rose' : 'fell'} ${Math.abs(percent).toFixed(1)}%`;

/** Where the prices come from. A demo's replay real years, one a minute: this says which, and what happened in it. */
function Prices({ view: { fund } }: { view: FundView }) {
  const at = useNow();
  const first = replayYearOf(fund.id, fund.createdAt);
  if (first === null) {
    return <p className="note">Prices are live, so this moves when the markets do.</p>;
  }
  if (isOpen(fund, at)) {
    return (
      <p className="note">
        This demo lived through <b>{first}</b> to <b>{replayYearOf(fund.id, fund.unlock - 1)}</b>, a year a minute.
        {hasMoney(fund) && ' The money is still in it, so what it’s worth has kept moving since.'}
      </p>
    );
  }
  const year = replayYearOf(fund.id, at)!;
  const { stocks, bills, gold } = returnsIn(year);
  return (
    <p className="note">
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
