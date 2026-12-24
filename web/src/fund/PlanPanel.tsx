import { useState } from 'react';
import { formatCountdown, isDemo } from '../lib/time.ts';
import { useNow } from '../lib/useNow.ts';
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
      <p>
        It gets steadier as {record.name || 'the child'} gets older.
        {isDemo(fund) && ` In this demo the whole plan runs in ${formatCountdown(fund.unlock - fund.createdAt)}.`}
      </p>
      <PlanSummary plan={fund.plan} start={fund.createdAt} ageAt={(time) => ageAt(view, time)} badYear={record.badYear} />
      <ChangePlan view={view} open={changing} onOpenChange={setChanging} />
    </section>
  );
}
