import { useState } from 'react';
import { toNumber } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { formatCountdown, formatDate, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { Lock } from '../ui/Icons.tsx';
import { Activity } from './Activity.tsx';
import { AddMoney, AddMoneyForm } from './AddMoney.tsx';
import { Balance, Worth } from './Balance.tsx';
import { ageAt, isOpen, secondsUntilOpen, type FundView } from './fundView.ts';
import { Holdings } from './Holdings.tsx';
import { OpenFund } from './OpenFund.tsx';
import { Shore } from './Shore.tsx';
import { TryToBreakIt } from './TryToBreakIt.tsx';
import { UseRecoveryCode } from './UseRecoveryCode.tsx';
import { WhoCan } from './WhoCan.tsx';

/** The first screen: what it's worth, and the one thing to do next. */
export function OverviewTab({ view }: { view: FundView }) {
  const [adding, setAdding] = useState(false);
  const { fund, record } = view;
  const at = useNow();
  const opened = isOpen(fund, at);
  const isParent = Boolean(record.code);
  const age = ageAt(view, fund.unlock);
  const when = isDemo(fund) ? `in ${formatCountdown(secondsUntilOpen(fund, at))}` : `on ${formatDate(fund.unlock)}`;

  return (
    <>
      <div className="shore-stage">
        <Shore view={view}>
          <Worth view={view} />
        </Shore>
        <aside className="shore-card">
          {opened && !isParent && toNumber(fund.value) > 0 ? (
            <UseRecoveryCode view={view} opened />
          ) : opened ? (
            <OpenFund view={view} />
          ) : (
            <>
              <section className={isParent ? 'card add-card' : 'card add-card guest'}>
                <h2>{isParent ? 'Add money' : `Add to ${possessive(record.name).replace('This', 'this')} fund`}</h2>
                {!isParent && (
                  <p>
                    Nothing to install and no account to make. What you add is a gift: only the parent can take it out,
                    once the fund opens.
                  </p>
                )}
                <AddMoneyForm view={view} />
              </section>
              <div className="locked">
                <Lock />
                <div>
                  Opens {when}
                  {age !== null && `, when ${record.name || 'the child'} turns ${age}`}
                  <WhoCan isParent={isParent} />
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
      <Balance view={view} />
      {isDemo(fund) && !opened && <TryToBreakIt view={view} />}
      <div className="fund-lists">
        <Holdings fund={fund} />
        <Activity activity={view.activity} error={view.activityError} />
      </div>
      {!opened && (
        <div className="add-bar">
          <button type="button" className="button" onClick={() => setAdding(true)}>
            Add money
          </button>
        </div>
      )}
      <AddMoney view={view} open={adding} onOpenChange={setAdding} />
    </>
  );
}
