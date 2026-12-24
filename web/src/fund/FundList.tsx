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
  now: GrowthPoint;
  past: GrowthPoint[];
}

const summarise = (fund: Fund, past: GrowthPoint[]): Summary => ({
  past,
  now: { time: fund.holdings[0]!.priceTime, value: toNumber(fund.value), putIn: toNumber(fund.putIn) },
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
  const held = Object.values(summaries).flatMap((fund) => (fund !== 'failed' && fund.now.value > 0 ? [fund.now] : []));
  const total = held.reduce(
    (sum, { time, value, putIn }) => ({ time, value: sum.value + value, putIn: sum.putIn + putIn }),
    { time: 0, value: 0, putIn: 0 },
  );

  return (
    <>
      {held.length > 1 && (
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
                      <b>{formatDollars(summary.now.value.toFixed(2))}</b>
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

function change(point: GrowthPoint): string {
  if (point.putIn === 0) return 'Nothing put in yet';
  if (point.value === 0) return 'Opened, and taken out';
  const grown = gain(null, point);
  if (Math.abs(grown) < 0.01) return 'All of it put in by family';
  return `${grown > 0 ? 'Up' : 'Down'} ${formatDollars(Math.abs(grown).toFixed(2))}`;
}
