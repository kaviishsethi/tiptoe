import type { Activity as Entry } from '@tiptoe/sdk';
import { explorerUrl } from '../lib/explorer.ts';
import { formatAgo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';

export function Activity({ activity, error }: { activity: Entry[]; error: string | null }) {
  const at = useNow(15);
  const newestFirst = [...activity].sort((a, b) => b.time - a.time);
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
          {newestFirst.map((entry, index) => (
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
    </section>
  );
}
