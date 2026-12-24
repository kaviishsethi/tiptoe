import { useState } from 'react';
import { formatCountdown, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
import { PlanSource } from '../ui/PlanNotes.tsx';
import { PlanSummary } from '../ui/PlanSummary.tsx';
import { ChangePlan } from './ChangePlan.tsx';
import { ageAt, type FundView } from './fundView.ts';

export function PlanPanel({ view }: { view: FundView }) {
  const [changing, setChanging] = useState(false);
  const { fund, record } = view;
  const at = useNow(10);
  const isOpen = at >= fund.unlock;
  return (
    <section className="panel wide">
      <div className="panel-head">
        <h2>The plan you approved</h2>
        {!isOpen && record.age !== undefined && (
          <button type="button" className="button quiet" onClick={() => setChanging(true)}>
            Change the plan
          </button>
        )}
      </div>
      {record.approved && (
        <>
          <p>{record.approved.explanation}</p>
          <PlanSource source={record.approved.source} />
        </>
      )}
      {isDemo(fund) && (
        <p>
          <b>In this demo the whole plan runs in {formatCountdown(fund.unlock - fund.createdAt)}.</b>
        </p>
      )}
      <PlanSummary
        plan={fund.plan}
        start={fund.createdAt}
        ageAt={(time) => ageAt(view, time)}
        badYear={record.approved?.badYear}
      />
      <ChangePlan view={view} open={changing} onOpenChange={setChanging} />
    </section>
  );
}
