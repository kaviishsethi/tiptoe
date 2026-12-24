import { client } from '../client.ts';
import { getGiver } from '../lib/giver.ts';
import { formatDollars, toNumber } from '../lib/money.ts';
import { keyFromCode } from '../lib/recovery.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { Lock } from '../ui/Icons.tsx';
import type { FundView } from './fundView.ts';

/** The day has come: takes everything out with the parent's key. */
export function OpenFund({ view }: { view: FundView }) {
  const { fund, record, confirm } = view;
  const { state, run } = useAction(async () => {
    const amount = fund.value;
    const tx = await client.withdraw({ fundId: fund.id, to: getGiver().address, key: keyFromCode(record.code!) });
    await confirm(
      `The fund is open. What was in it, worth about ${formatDollars(amount)}, is in this browser’s test account.`,
      tx,
    );
  });

  return (
    <section className="card">
      <h2>{toNumber(fund.value) > 0 ? 'It’s time' : 'Opened'}</h2>
      {toNumber(fund.value) > 0 ? (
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
