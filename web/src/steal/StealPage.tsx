import type { AttackKind, AttackResult, Fund } from '@tiptoe/sdk';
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
import { ThiefSand } from './ThiefSand.tsx';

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
          <Link href="/demo" className="button">
            Make a demo fund
          </Link>
        </div>
      </Frame>
    );
  }

  const tried = Object.values(results);
  const gotThrough = tried.some(({ blocked }) => !blocked);

  return (
    <Frame dark demo>
      <div className="steal">
        <div className="steal-top">
          <div>
            <h1>You’ve stolen the AI’s key</h1>
            <p className="lead">
              It’s the real key behind every trade in {possessive(name).replace('This', 'this')} demo fund. Being
              quantum-safe makes it hard to forge, but you took the key itself. Our server signs each try with it and
              shows you exactly what the contract says back. How much can you take?
            </p>
          </div>
          <dl className="loot" aria-live="polite">
            <Figure label="Still in the fund" value={fund?.value ? formatDollars(fund.value) : '…'} />
            <Figure label="You took out" value={gotThrough ? 'See below' : '$0'} />
            <Figure
              label={fund ? `Trading costs, limit ${fund.plan.lossCap}%` : 'Trading costs'}
              value={fund ? `${fund.lossUsed.toFixed(2)}%` : '…'}
            />
          </dl>
        </div>
        {error && (
          <p className="problem" role="status">
            {error}
          </p>
        )}
        <ThiefSand tries={tried.length} />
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
        {tried.length === ATTACKS.length && fund && <Verdict gotThrough={gotThrough} fund={fund} />}
        <p>
          <Link href={back} className="text-link">
            Back to {possessive(name).replace('This', 'the')} fund
          </Link>
        </p>
      </div>
    </Frame>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Verdict({ gotThrough, fund }: { gotThrough: boolean; fund: Fund }) {
  if (gotThrough) {
    return (
      <div className="verdict" role="status">
        <h2>Something got through</h2>
        <p>At least one try above was not blocked. That is a fault in our rules, and it needs fixing.</p>
      </div>
    );
  }
  return (
    <div className="verdict" role="status">
      <h2>Four tries, nothing taken out</h2>
      <p>
        A thief can still waste a little on pointless trades. The plan caps that at {fund.plan.lossCap}% of the fund in
        a year, and then trading stops. The rules live in the contract, so there is nobody to trick or phone.
      </p>
      <p>
        They could also buy and sell at bad moments, though only inside the plan. Markets can make any fund fall, and
        the contract does not cover that. A parent can switch trading off at any time.
      </p>
    </div>
  );
}
