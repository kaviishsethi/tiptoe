import type { AttackKind, AttackResult } from '@tiptoe/sdk';
import { useState } from 'react';
import { Link } from 'wouter';
import { formatDollars } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { loadFund } from '../lib/storage.ts';
import { isDemo } from '../lib/time.ts';
import { useFund } from '../lib/useFund.ts';
import { Frame } from '../ui/Frame.tsx';
import { AttackRow } from './AttackRow.tsx';
import { ATTACKS } from './attacks.ts';
import { ThiefTrail } from './ThiefTrail.tsx';

export function StealPage({ id }: { id: string }) {
  const { fund, error, refresh } = useFund(id);
  const [results, setResults] = useState<Partial<Record<AttackKind, AttackResult>>>({});
  const [trying, setTrying] = useState<AttackKind | null>(null);
  const name = loadFund(id)?.name ?? '';
  const back = `/fund/${encodeURIComponent(id)}`;

  if (fund && !isDemo(fund)) {
    return (
      <Frame dark>
        <div className="narrow">
          <h1>Not on a real one</h1>
          <p>Break-ins are only for demo funds. This fund is held by the same contract and the same rules.</p>
          <Link href="/demo" className="button light">
            Make a demo fund
          </Link>
        </div>
      </Frame>
    );
  }

  const tried = Object.values(results);
  const gotThrough = tried.some(({ blocked }) => !blocked);

  return (
    <Frame dark>
      <div className="steal">
        <div className="steal-top">
          <div>
            <h1>You’ve stolen the AI’s key</h1>
            <p className="lead">
              It’s the real key our AI trades {possessive(name).replace('This', 'this')} demo fund with. Our server
              signs each try with it and shows you exactly what the contract says back. How much can you take?
            </p>
          </div>
          <dl className="loot" aria-live="polite">
            <div>
              <dt>Still in the fund</dt>
              <dd>{fund ? formatDollars(fund.value) : '…'}</dd>
            </div>
            <div>
              <dt>You got away with</dt>
              <dd>{gotThrough ? 'See below' : '$0'}</dd>
            </div>
          </dl>
        </div>
        {error && (
          <p className="problem" role="status">
            {error}
          </p>
        )}
        <ThiefTrail tries={tried.length} />
        <ol className="attacks">
          {ATTACKS.map((attack) => (
            <AttackRow
              key={attack.kind}
              fundId={id}
              attack={attack}
              result={results[attack.kind]}
              disabled={trying !== null && trying !== attack.kind}
              onStart={() => setTrying(attack.kind)}
              onEnd={(result) => {
                setTrying(null);
                if (result) setResults((earlier) => ({ ...earlier, [attack.kind]: result }));
                void refresh();
              }}
            />
          ))}
        </ol>
        {tried.length === ATTACKS.length && <Verdict gotThrough={gotThrough} />}
        <p>
          <Link href={back} className="text-link">
            Back to {possessive(name).replace('This', 'the')} fund
          </Link>
        </p>
      </div>
    </Frame>
  );
}

function Verdict({ gotThrough }: { gotThrough: boolean }) {
  return (
    <div className="verdict" role="status">
      <h2>{gotThrough ? 'Something got through' : 'Four tries, nothing taken'}</h2>
      <p>
        {gotThrough
          ? 'At least one try above was not blocked. That is a fault in our rules, and it needs fixing.'
          : 'The rules live in the contract, so there is nobody to trick or phone. Markets can still make the fund fall. A thief with the AI’s key can’t empty it.'}
      </p>
    </div>
  );
}
