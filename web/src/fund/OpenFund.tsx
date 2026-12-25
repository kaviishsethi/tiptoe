import { client } from '../client.ts';
import { getGiver } from '../lib/giver.ts';
import { formatDollars } from '../lib/money.ts';
import { keyFromCode } from '../lib/recovery.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { Lock } from '../ui/Icons.tsx';
import { hasMoney, type FundView } from './fundView.ts';

/** The day has come: takes everything out with the parent's key. */
export function OpenFund({ view }: { view: FundView }) {
  const { fund, record, confirm } = view;
  const { state, run } = useAction(async () => {
    const amount = fund.value === null ? '' : `, worth about ${formatDollars(fund.value)},`;
    const tx = await client.withdraw({ fundId: fund.id, to: getGiver().address, key: keyFromCode(record.code!) });
    await confirm(`The fund is open. What was in it${amount} is in this browser’s test account.`, tx);
  });

  return (
    <section className="card">
      <h2>{hasMoney(fund) ? 'It’s time' : 'Opened'}</h2>
      {hasMoney(fund) ? (
        <>
          <p className="locked">
            <Lock open /> The date has passed, so your key can open it.
          </p>
          <p>Everything goes to this browser’s test account as it is: the stocks, treasury bills, gold and cash.</p>
          <Action
            state={state}
            onRun={() => void run()}
            working="Signing with your quantum-safe key and taking the money out. This usually takes 5 to 20 seconds."
          >
            Open the fund
          </Action>
        </>
      ) : (
        <p>There’s no money left in this fund.</p>
      )}
    </section>
  );
}
