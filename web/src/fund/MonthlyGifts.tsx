import type { Monthly } from '@tiptoe/sdk';
import { client } from '../client.ts';
import { getGiver } from '../lib/giver.ts';
import { formatDollars } from '../lib/money.ts';
import { formatDate, isDemo } from '../lib/time.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import type { FundView } from './fundView.ts';

/** Who is adding what each month. */
export function MonthlyGifts({ view }: { view: FundView }) {
  const { monthly } = view.fund;
  return (
    <section className="card">
      <h2>Adding every month</h2>
      {monthly.length === 0 ? (
        <p>Nobody yet. Small and regular does most of the work.</p>
      ) : (
        <ul className="monthly">
          {monthly.map((gift) => (
            <MonthlyRow key={gift.id} monthly={gift} view={view} />
          ))}
        </ul>
      )}
    </section>
  );
}

function MonthlyRow({ monthly, view }: { monthly: Monthly; view: FundView }) {
  const giver = getGiver();
  const isMine = monthly.from === giver.address;
  const { state, run } = useAction(async () => {
    const tx = await client.stopMonthly({ monthlyId: monthly.id, giver });
    await view.confirm('Your monthly addition has stopped.', tx);
  });
  return (
    <li>
      <p>
        <b>{formatDollars(monthly.amount)} a month</b> from {isMine ? 'you' : 'someone in the family'}.
        {!isDemo(view.fund) && ` Next on ${formatDate(monthly.nextDue)}.`}
      </p>
      {isMine && (
        <Action
          state={state}
          onRun={() => void run()}
          quiet
          working="Stopping it on Stellar. This usually takes 5 to 20 seconds."
        >
          Stop
        </Action>
      )}
    </li>
  );
}
