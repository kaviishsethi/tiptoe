import type { Monthly } from '@tiptoe/sdk';
import { client } from '../client.ts';
import { getGiver } from '../lib/giver.ts';
import { formatDollars } from '../lib/money.ts';
import { formatDate, isDemo } from '../lib/time.ts';
import { useAction } from '../lib/useAction.ts';
import { useNow } from '../lib/useNow.ts';
import { Action } from '../ui/Action.tsx';
import type { FundView } from './fundView.ts';

export function MonthlyPanel({ view, onAdd }: { view: FundView; onAdd: () => void }) {
  const { fund } = view;
  const isOpen = useNow() >= fund.unlock;
  return (
    <section className="panel">
      <h2>Every month</h2>
      {fund.monthly.length === 0 ? (
        !isOpen && <p>Nobody is adding monthly yet. Small and regular does most of the work.</p>
      ) : (
        <ul className="monthly">
          {fund.monthly.map((monthly) => (
            <MonthlyRow key={monthly.id} monthly={monthly} view={view} />
          ))}
        </ul>
      )}
      {isOpen ? (
        <p>The fund has reached its date, so it takes no more money.</p>
      ) : (
        <button type="button" className="button quiet" onClick={onAdd}>
          Add monthly
        </button>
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
