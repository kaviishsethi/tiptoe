import { Link } from 'wouter';
import { isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { ThiefSand } from '../steal/ThiefSand.tsx';
import { Tick } from '../ui/Icons.tsx';
import { isOpen, type FundView } from './fundView.ts';
import { OpenFund } from './OpenFund.tsx';
import { UseRecoveryCode } from './UseRecoveryCode.tsx';

/** What the contract lets each of them do. Anything not ticked is refused by the contract itself. */
const RIGHTS = [
  { what: 'Add money', parent: true, family: true, ai: true },
  { what: 'Change the plan', parent: true, family: false, ai: false },
  { what: 'Trade in the plan', parent: false, family: false, ai: true },
  { what: 'Take out, after the date', parent: true, family: false, ai: false },
  { what: 'Take out early', parent: false, family: false, ai: false },
];

/** Who can do what, when it opens, and a chance to test both. */
export function SafetyTab({ view }: { view: FundView }) {
  const { fund, record } = view;
  const opened = isOpen(fund, useNow());
  return (
    <div className="columns">
      <section className="column">
        <h1>Who can do what</h1>
        <p>The rules live in a contract on Stellar. Nobody can edit it, including us.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Who can do what">
          <table className="rights">
            <thead>
              <tr>
                <td />
                <th scope="col">Parent</th>
                <th scope="col">Family</th>
                <th scope="col">AI</th>
              </tr>
            </thead>
            <tbody>
              {RIGHTS.map(({ what, parent, family, ai }) => (
                <tr key={what}>
                  <th scope="row">{what}</th>
                  {[parent, family, ai].map((can, index) => (
                    <td key={index}>{can ? <Yes /> : <No />}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          The parent’s key is quantum-safe: money that waits years needs a signature that stays safe for years. None of
          this protects against markets falling.
        </p>
        {isDemo(fund) && !opened && (
          <section className="steal-invite dark">
            <ThiefSand tries={0} />
            <h2>What if someone steals the AI’s key?</h2>
            <p>You try. We’ll hand you the real one.</p>
            <Link href={`/fund/${encodeURIComponent(fund.id)}/steal`} className="button">
              Try to steal it
            </Link>
          </section>
        )}
      </section>
      <aside className="aside">
        {record.code ? (
          <OpenFund view={view} />
        ) : (
          <UseRecoveryCode fund={fund} onCode={(code) => view.remember({ code })} />
        )}
      </aside>
    </div>
  );
}

const Yes = () => (
  <span className="yes">
    <Tick />
    <span className="sr-only">Yes</span>
  </span>
);
const No = () => (
  <span className="no">
    <span aria-hidden="true">–</span>
    <span className="sr-only">No</span>
  </span>
);
