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
import { GrowthChart } from '../ui/GrowthChart.tsx';
import { Segments } from '../ui/Segments.tsx';
import { ageAt, isOpen, type FundView } from './fundView.ts';

/** What the fund is worth and how it got there. Pointing at the line changes the figure. */
export function Balance({ view }: { view: FundView }) {
  const { fund, history, record } = view;
  const at = useNow();
  const [picked, setPicked] = useState<LookBack>('all');
  const [chosen, setChosen] = useState<number | null>(null);

  const past = useMemo(() => pastPoints(fund, history), [fund, history]);
  const ranges = lookBacks(fund, past);
  const range = ranges.includes(picked) ? picked : 'all';
  const points = within(past, range);
  const pointed = chosen === null ? undefined : points[chosen];
  const today = { time: at, value: toNumber(fund.value), putIn: toNumber(fund.putIn) };

  const moment = (time: number) => {
    if (!isDemo(fund)) return formatMoment(time, points);
    const age = ageAt(view, time);
    return age === null ? formatDate(time) : `at ${age}`;
  };

  return (
    <section className="balance" aria-labelledby="fund-name">
      <h1 id="fund-name" className="sr-only">
        {possessive(record.name)} fund
      </h1>
      <p className="worth">
        <span className="when">{pointed ? `Worth ${moment(pointed.time)}` : 'Worth today'}</span>
        <strong>{formatDollars((pointed ?? today).value.toFixed(2))}</strong>
        {pointed || today.value > 0 ? (
          <Change point={pointed ?? today} />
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
            chosen={chosen !== null && chosen < points.length ? chosen : null}
            onChoose={setChosen}
            describe={({ time, value, putIn }) =>
              `Worth ${formatWhole(value)} ${moment(time)}, ${formatWhole(putIn)} put in`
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
          <p className="note">
            Test stock prices are made up. They swing 5% either way every half hour and go nowhere over time.
          </p>
        </>
      ) : (
        <p className="chart-empty">
          {today.putIn ? 'The line starts in a moment.' : 'The line starts when the first money goes in.'}
        </p>
      )}
    </section>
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
