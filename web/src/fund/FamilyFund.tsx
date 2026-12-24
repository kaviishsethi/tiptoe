import { useState } from 'react';
import { useNow } from '../lib/useNow.ts';
import { possessive } from '../lib/names.ts';
import { Activity } from './Activity.tsx';
import { AddMoney } from './AddMoney.tsx';
import { FundHero } from './FundHero.tsx';
import { isOpen, type FundView } from './fundView.ts';
import { Holdings } from './Holdings.tsx';
import { MonthlyPanel } from './MonthlyPanel.tsx';
import { Trail } from './Trail.tsx';
import { UseRecoveryCode } from './UseRecoveryCode.tsx';

/** What a grandparent or godparent sees: whose fund it is, and how to add to it. */
export function FamilyFund({ view }: { view: FundView }) {
  const [adding, setAdding] = useState(false);
  const opened = isOpen(view.fund, useNow());
  const { name } = view.record;
  return (
    <>
      <FundHero view={view}>
        <p>
          {name ? `You’ve been invited to help fill ${possessive(name)} fund.` : 'Anyone can add to this fund.'} There’s
          nothing to install and no account to make. What you add is a gift: only the parent can take it out, once the
          fund opens.
        </p>
        <div className="actions">
          <button type="button" className="button" onClick={() => setAdding(true)}>
            Add money
          </button>
        </div>
      </FundHero>
      <Trail view={view} />
      <div className="panels">
        <Holdings fund={view.fund} />
        {!opened && <MonthlyPanel view={view} onAdd={() => setAdding(true)} />}
      </div>
      <Activity activity={view.activity} error={view.activityError} />
      <UseRecoveryCode fund={view.fund} onCode={(code) => view.remember({ code })} />
      <AddMoney view={view} open={adding} onOpenChange={setAdding} />
    </>
  );
}
