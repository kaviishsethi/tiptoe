import { worstYear, type Dollars, type Plan, type Range, type Stage, type Timestamp } from '@tiptoe/sdk';
import { formatDollars, toNumber } from '../lib/money.ts';
import { stageAt } from '../lib/plan.ts';
import { now } from '../lib/time.ts';
import { PlanChart } from './PlanChart.tsx';

const EXAMPLE = 1000;

/** What history's worst year did to this mix. A fact from the record, worked out by code. */
export function BadYear({ stage }: { stage: Stage }) {
  const { year, fall } = worstYear(stage);
  const percent = Math.round(fall);
  return (
    <p className="bad-year">
      {percent > 0 ? (
        <>
          <b>
            In {year}, its worst year since 1928, this mix fell about {percent}%.
          </b>{' '}
          {formatDollars(EXAMPLE)} became about {formatDollars(EXAMPLE * (1 - percent / 100))}. A year like that can
          come again.
        </>
      ) : (
        <>
          <b>This mix has not had a losing year since 1928.</b> That does not mean it never will.
        </>
      )}
    </p>
  );
}

interface PlanSummaryProps {
  plan: Plan;
  start: Timestamp;
  ageAt: (time: Timestamp) => number | null;
  monthly?: { amount: Dollars; goal: Dollars };
}

/** What a parent needs to grasp before signing: the mix over time, a bad year, and the monthly amount. */
export function PlanSummary({ plan, start, ageAt, monthly }: PlanSummaryProps) {
  return (
    <div className="plan-summary">
      <PlanChart plan={plan} start={start} ageAt={ageAt} />
      <BadYear stage={stageAt(plan, now())} />
      {monthly && (
        <p>
          <b>Add about {formatDollars(Math.ceil(toNumber(monthly.amount)))} a month</b> to aim for{' '}
          {formatDollars(monthly.goal)} by the time it opens. That much got there in three out of four runs of years
          since 1928. It is an estimate, not a promise.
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
