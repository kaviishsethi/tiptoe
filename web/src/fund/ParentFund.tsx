import { useState } from 'react';
import { isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { Activity } from './Activity.tsx';
import { AddMoney } from './AddMoney.tsx';
import { AgentPanel } from './AgentPanel.tsx';
import { FundHero } from './FundHero.tsx';
import { isOpen, type FundView } from './fundView.ts';
import { Holdings } from './Holdings.tsx';
import { Invite } from './Invite.tsx';
import { MonthlyPanel } from './MonthlyPanel.tsx';
import { OpenFund } from './OpenFund.tsx';
import { PlanPanel } from './PlanPanel.tsx';
import { StealInvite } from './StealInvite.tsx';
import { Trail } from './Trail.tsx';

export function ParentFund({ view }: { view: FundView }) {
  const [open, setOpen] = useState<'add' | 'invite' | null>(null);
  const opened = isOpen(view.fund, useNow());
  const dialog = (name: 'add' | 'invite') => ({
    open: open === name,
    onOpenChange: (next: boolean) => setOpen(next ? name : null),
  });
  return (
    <>
      <FundHero view={view}>
        <div className="actions">
          <button type="button" className="button" onClick={() => setOpen('add')}>
            Add money
          </button>
          <button type="button" className="button quiet" onClick={() => setOpen('invite')}>
            Invite family
          </button>
        </div>
      </FundHero>
      <Trail view={view} />
      {isDemo(view.fund) && !opened && <StealInvite fundId={view.fund.id} />}
      <div className="panels">
        <Holdings fund={view.fund} />
        {opened ? <OpenFund view={view} /> : <AgentPanel view={view} />}
      </div>
      <PlanPanel view={view} />
      {!opened && (
        <div className="panels">
          <MonthlyPanel view={view} onAdd={() => setOpen('add')} />
          <OpenFund view={view} />
        </div>
      )}
      <Activity activity={view.activity} error={view.activityError} />
      <AddMoney view={view} {...dialog('add')} />
      <Invite record={view.record} {...dialog('invite')} />
    </>
  );
}
