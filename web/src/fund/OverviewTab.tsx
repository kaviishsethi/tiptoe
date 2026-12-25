import { useState } from 'react';
import { possessive } from '../lib/names.ts';
import { formatCountdown, formatDate, isDemo, yearsSince } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { Lock } from '../ui/Icons.tsx';
import { Sand, type SandFrame } from '../ui/Sand.tsx';
import { Activity } from './Activity.tsx';
import { AddMoney, AddMoneyForm } from './AddMoney.tsx';
import { Balance } from './Balance.tsx';
import { ageAt, hasMoney, isOpen, secondsUntilOpen, type FundView } from './fundView.ts';
import { FundKey } from './FundKey.tsx';
import { Holdings } from './Holdings.tsx';
import { OpenFund } from './OpenFund.tsx';
import { TryToBreakIt } from './TryToBreakIt.tsx';
import { UseRecoveryCode } from './UseRecoveryCode.tsx';
import { WhoCan } from './WhoCan.tsx';

/** Bare sand under the figures. The day passes as the child grows: dawn at the start, low sun once the fund opens. */
const shoreAt = (lived: number, width: number, height: number, pointer: SandFrame['pointer']) => ({
  prints: [],
  light: {
    x: pointer?.x ?? width * (-0.05 + 0.5 * lived),
    y: pointer?.y ?? -height * 0.35,
    height: height * (width > 900 ? 1 : 0.6),
  },
  hour: 0.05 + 0.6 * lived ** 2,
});

/** The first screen: what it's worth, and the one thing to do next. */
export function OverviewTab({ view }: { view: FundView }) {
  const [adding, setAdding] = useState(false);
  const { fund, record } = view;
  const at = useNow();
  const opened = isOpen(fund, at);
  const isGuardian = Boolean(record.code);
  const age = ageAt(view, fund.unlock);
  const when = isDemo(fund) ? `in ${formatCountdown(secondsUntilOpen(fund, at))}` : `on ${formatDate(fund.unlock)}`;

  const years = Math.round((fund.unlock - fund.createdAt) / fund.yearLength);
  const lived = opened ? 1 : yearsSince(fund, at) / years;

  return (
    <>
      <h1 className="sr-only">{possessive(record.name)} fund</h1>
      <div className="shore">
        <Sand scene={({ width, height, pointer }) => shoreAt(lived, width, height, pointer)} />
        <Balance view={view} />
        <aside className="shore-card">
          {opened && !isGuardian && hasMoney(fund) ? (
            <UseRecoveryCode view={view} opened />
          ) : opened ? (
            <OpenFund view={view} />
          ) : (
            <>
              <section className={isGuardian ? 'card add-card' : 'card add-card guest'}>
                <h2>{isGuardian ? 'Add money' : `Add to ${possessive(record.name).replace('This', 'this')} fund`}</h2>
                {!isGuardian && (
                  <p>
                    Nothing to install and no account to make. What you add is a gift: only the fund’s guardians can
                    take it out, once it opens.
                  </p>
                )}
                <AddMoneyForm view={view} />
              </section>
              <div className="locked">
                <Lock />
                <div>
                  Opens {when}
                  {age !== null && `, when ${record.name || 'the child'} turns ${age}`}
                  <WhoCan isGuardian={isGuardian} two={fund.keys.length > 1} />
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
      {!opened && <FundKey view={view} />}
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
