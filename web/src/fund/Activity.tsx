import type { Activity as Entry } from '@tiptoe/sdk';
import { useState } from 'react';
import { explorerUrl } from '../lib/explorer.ts';
import { formatAgo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';

const FIRST_FEW = 8;

export function Activity({ activity, error }: { activity: Entry[]; error: string | null }) {
  const at = useNow(15);
  const [all, setAll] = useState(false);
  const newestFirst = [...activity].sort((a, b) => b.time - a.time);
  const shown = all ? newestFirst : newestFirst.slice(0, FIRST_FEW);
  return (
    <section className="panel wide">
      <h2>What’s happened</h2>
      {error && (
        <p className="problem">
          <b>We couldn’t read the latest history.</b> {error}
        </p>
      )}
      {newestFirst.length === 0 ? (
        !error && <p>Nothing yet.</p>
      ) : (
        <ol className="activity">
          {shown.map((entry, index) => (
            <li key={`${entry.txHash}-${entry.kind}-${index}`}>
              <p>{entry.text}</p>
              <time dateTime={new Date(entry.time * 1000).toISOString()}>{formatAgo(entry.time, at)}</time>
              <a
                href={explorerUrl(entry.txHash)}
                target="_blank"
                rel="noreferrer"
                aria-label={`See on Stellar: ${entry.text}`}
              >
                See on Stellar
              </a>
            </li>
          ))}
        </ol>
      )}
      {shown.length < newestFirst.length && (
        <button type="button" className="button quiet" onClick={() => setAll(true)}>
          Show all {newestFirst.length}
        </button>
      )}
    </section>
  );
}
