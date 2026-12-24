import { useState } from 'react';
import { formatCountdown, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { PlanSource } from '../ui/PlanNotes.tsx';
import { PlanSummary } from '../ui/PlanSummary.tsx';
import { AgentPanel } from './AgentPanel.tsx';
import { ChangePlan } from './ChangePlan.tsx';
import { ageAt, isOpen, type FundView } from './fundView.ts';

/** What the parent approved, and the AI that keeps to it. */
export function PlanTab({ view }: { view: FundView }) {
  const [changing, setChanging] = useState(false);
  const { fund, record } = view;
  const canSteer = Boolean(record.code) && !isOpen(fund, useNow());
  return (
    <div className="columns">
      <section className="column plan">
        <h1>Bolder now, steadier later</h1>
        {record.approved && (
          <div className="plan-words">
            <p>{record.approved.explanation}</p>
            <PlanSource source={record.approved.source} />
          </div>
        )}
        {isDemo(fund) && (
          <p className="note">In this demo the whole plan runs in {formatCountdown(fund.unlock - fund.createdAt)}.</p>
        )}
        <PlanSummary
          plan={fund.plan}
          start={fund.createdAt}
          ageAt={(time) => ageAt(view, time)}
          badYear={record.approved?.badYear}
        />
        {canSteer && record.age !== undefined && (
          <button type="button" className="button quiet" onClick={() => setChanging(true)}>
            Change the plan
          </button>
        )}
      </section>
      {canSteer && (
        <aside className="aside">
          <AgentPanel view={view} />
        </aside>
      )}
      <ChangePlan view={view} open={changing} onOpenChange={setChanging} />
    </div>
  );
}
