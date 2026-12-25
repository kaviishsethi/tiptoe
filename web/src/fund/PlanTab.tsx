import { useState } from 'react';
import { stageAt } from '../lib/plan.ts';
import { formatCountdown, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { BadYear } from '../ui/BadYear.tsx';
import { ExactLimits } from '../ui/ExactLimits.tsx';
import { PlanChart } from '../ui/PlanChart.tsx';
import { PlanSource } from '../ui/PlanNotes.tsx';
import { AgentPanel } from './AgentPanel.tsx';
import { ChangePlan } from './ChangePlan.tsx';
import { ageAt, isOpen, type FundView } from './fundView.ts';
import { UseRecoveryCode } from './UseRecoveryCode.tsx';

/** What the parent approved, and the trading that keeps to it. */
export function PlanTab({ view }: { view: FundView }) {
  const [changing, setChanging] = useState(false);
  const { fund, record } = view;
  const at = useNow();
  const canSteer = Boolean(record.code) && !isOpen(fund, at);
  const age = (time: number) => ageAt(view, time);
  return (
    <div className="columns">
      <section className="column plan">
        <h1>Bolder now, steadier later</h1>
        {record.approved && <p className="lead">{record.approved.explanation}</p>}
        <PlanChart plan={fund.plan} start={fund.createdAt} ageAt={age} fundId={fund.id} />
        {record.approved && <PlanSource source={record.approved.source} />}
      </section>
      <aside className="aside">
        <section className="card">
          <h2>{canSteer ? 'You set the limits' : 'The limits are set'}</h2>
          <BadYear stage={stageAt(fund.plan, at)} />
          {isDemo(fund) && <p>In this demo the whole plan runs in {formatCountdown(fund.unlock - fund.createdAt)}.</p>}
          {canSteer && record.age !== undefined && (
            <button type="button" className="button quiet" onClick={() => setChanging(true)}>
              Change the plan
            </button>
          )}
          <ExactLimits plan={fund.plan} ageAt={age} />
        </section>
        {canSteer && <AgentPanel view={view} />}
        {!record.code && !isOpen(fund, at) && <UseRecoveryCode view={view} />}
      </aside>
      <ChangePlan view={view} open={changing} onOpenChange={setChanging} />
    </div>
  );
}
