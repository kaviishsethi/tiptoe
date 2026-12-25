import type { Fund } from '@tiptoe/sdk';
import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { client } from '../client.ts';
import { gain, growthLine, pastPoints, type GrowthPoint } from '../lib/growth.ts';
import { formatDollars, toNumber } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import type { FundRecord } from '../lib/storage.ts';
import { Sparkline } from '../ui/Sparkline.tsx';

interface Summary {
  /** Its value is null while something in the fund has no price. */
  now: Omit<GrowthPoint, 'value'> & { value: number | null };
  past: GrowthPoint[];
}

const summarise = (fund: Fund, past: GrowthPoint[]): Summary => ({
  past,
  now: {
    time: fund.pricedAt,
    value: fund.value === null ? null : toNumber(fund.value),
    putIn: toNumber(fund.putIn),
  },
});

/** Every child's fund side by side, with one total when there is more than one. */
export function FundList({ records }: { records: FundRecord[] }) {
  const [summaries, setSummaries] = useState<Record<string, Summary | 'failed'>>({});

  useEffect(() => {
    for (const { id } of records) {
      Promise.all([client.getFund(id), client.getHistory(id).catch(() => [])]).then(
        ([fund, history]) => setSummaries((all) => ({ ...all, [id]: summarise(fund, pastPoints(fund, history)) })),
        () => setSummaries((all) => ({ ...all, [id]: 'failed' })),
      );
    }
  }, [records]);

  // A fund that has been opened and emptied is not a loss, so it is left out of the total.
  const held = Object.values(summaries).flatMap((fund) =>
    fund !== 'failed' && fund.now.value !== 0 ? [fund.now] : [],
  );
  // A total that quietly left out a fund we can't value would read as a loss, so then there is none.
  const total = held.reduce<GrowthPoint | null>(
    (sum, { time, value, putIn }) =>
      sum && value !== null ? { time, value: sum.value + value, putIn: sum.putIn + putIn } : null,
    { time: 0, value: 0, putIn: 0 },
  );

  return (
    <>
      {total && held.length > 1 && (
        <p className="worth all-funds">
          All together
          <strong>{formatDollars(total.value.toFixed(2))}</strong>
          <span>{growthLine(total)}</span>
        </p>
      )}
      <ul className="fund-list">
        {records.map(({ id, name, code }) => {
          const summary = summaries[id];
          return (
            <li key={id}>
              <Link href={`/fund/${encodeURIComponent(id)}`}>
                <span className="fund-name">
                  <b>{possessive(name)} fund</b>
                  <small>{code ? 'You hold the key' : 'You’re helping to fill it'}</small>
                </span>
                {summary && summary !== 'failed' && <Sparkline points={summary.past} />}
                <span className="worth-now">
                  {!summary && <small>Reading…</small>}
                  {summary === 'failed' && <small>Couldn’t read this one</small>}
                  {summary && summary !== 'failed' && (
                    <>
                      <b>{formatDollars((summary.now.value ?? summary.now.putIn).toFixed(2))}</b>
                      <small>{change(summary.now)}</small>
                    </>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function change({ value, ...point }: Summary['now']): string {
  if (point.putIn === 0) return 'Nothing put in yet';
  if (value === null) return 'Put in so far';
  if (value === 0) return 'Opened, and taken out';
  const grown = gain(null, { ...point, value });
  if (Math.abs(grown) < 0.01) return 'All of it put in by family';
  return `${grown > 0 ? 'Up' : 'Down'} ${formatDollars(Math.abs(grown).toFixed(2))}`;
}
