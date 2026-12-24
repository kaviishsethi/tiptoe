import type { Dollars, Plan, Range, Timestamp } from '@tiptoe/sdk';
import { formatDollars, toNumber } from '../lib/money.ts';
import { PlanChart } from './PlanChart.tsx';

const EXAMPLE = 1000;

export function BadYear({ percent }: { percent: number }) {
  const fall = Math.round(percent);
  return (
    <p className="bad-year">
      <b>This could fall about {fall}% in a bad year.</b> {formatDollars(EXAMPLE)} could become about{' '}
      {formatDollars(EXAMPLE * (1 - fall / 100))}. Investments can fall as well as rise.
    </p>
  );
}

interface PlanSummaryProps {
  plan: Plan;
  start: Timestamp;
  ageAt: (time: Timestamp) => number | null;
  badYear?: number;
  monthly?: { amount: Dollars; goal: Dollars };
}

/** What a parent needs to grasp before signing: the mix over time, a bad year, and the monthly amount. */
export function PlanSummary({ plan, start, ageAt, badYear, monthly }: PlanSummaryProps) {
  return (
    <div className="plan-summary">
      <PlanChart plan={plan} start={start} ageAt={ageAt} />
      {badYear !== undefined && <BadYear percent={badYear} />}
      {monthly && (
        <p>
          <b>Add about {formatDollars(Math.ceil(toNumber(monthly.amount)))} a month</b> to aim for{' '}
          {formatDollars(monthly.goal)} by the time it opens. That is an estimate, not a promise.
        </p>
      )}
      <ExactLimits plan={plan} ageAt={ageAt} />
    </div>
  );
}

const range = ({ min, max }: Range) => (min === max ? `${min}%` : `${min} to ${max}%`);

function ExactLimits({ plan, ageAt }: Pick<PlanSummaryProps, 'plan' | 'ageAt'>) {
  return (
    <details>
      <summary>See the exact limits the contract enforces</summary>
      <p>
        The AI can move the mix inside these limits and nowhere else. If its trades ever cost more than {plan.lossCap}%
        of the fund in a year, trading stops. That cap covers trading costs, not market falls.
      </p>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Limits by age">
        <table>
          <thead>
            <tr>
              <th scope="col">Until</th>
              <th scope="col">Stocks</th>
              <th scope="col">Treasury bills</th>
              <th scope="col">Gold</th>
            </tr>
          </thead>
          <tbody>
            {plan.stages.map((stage, index) => {
              const age = ageAt(stage.until);
              return (
                <tr key={stage.until}>
                  <th scope="row">{age === null ? `Part ${index + 1}` : `Age ${age}`}</th>
                  <td>{range(stage.stocks)}</td>
                  <td>{range(stage.bills)}</td>
                  <td>{range(stage.gold)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
