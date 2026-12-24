import type { Plan, Range, Timestamp } from '@tiptoe/sdk';
import { useState } from 'react';
import { Dialog } from './Dialog.tsx';

interface ExactLimitsProps {
  plan: Plan;
  ageAt: (time: Timestamp) => number | null;
}

const range = ({ min, max }: Range) => (min === max ? `${min}%` : `${min} to ${max}%`);

/** The ranges the contract holds the AI to, for anyone who wants every number. */
export function ExactLimits({ plan, ageAt }: ExactLimitsProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="text-link" onClick={() => setOpen(true)}>
        See the exact limits
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="The limits the contract enforces">
        <p>
          The AI can move the mix inside these limits and nowhere else. If its trades ever cost more than {plan.lossCap}
          % of the fund in a year, trading stops. That cap covers trading costs, not market falls.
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
      </Dialog>
    </>
  );
}
