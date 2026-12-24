import { useState } from 'react';
import { client } from '../client.ts';
import { ensureTestDollars, getGiver } from '../lib/giver.ts';
import { formatDollars, parseDollars } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { AmountField } from '../ui/AmountField.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import type { FundView } from './fundView.ts';

interface AddMoneyProps {
  view: FundView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddMoney({ view, open, onOpenChange }: AddMoneyProps) {
  const { fund, record, confirm } = view;
  const [typed, setTyped] = useState('50');
  const [monthly, setMonthly] = useState(false);
  const amount = parseDollars(typed);

  const { state, run } = useAction(async () => {
    const input = { fundId: fund.id, amount: amount!, giver: getGiver() };
    await ensureTestDollars(amount!);
    const tx = monthly ? await client.startMonthly(input) : await client.deposit(input);
    onOpenChange(false);
    await confirm(
      monthly
        ? `${formatDollars(amount!)} a month is set up.`
        : `${formatDollars(amount!)} is in ${possessive(record.name)} fund.`,
      tx,
    );
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Add to ${possessive(record.name).replace('This', 'this')} fund`}
    >
      <AmountField label="How much?" value={typed} onChange={setTyped} suggestions={[25, 50, 100, 500]} />
      <fieldset className="choice">
        <legend>How often?</legend>
        <label>
          <input type="radio" name="often" checked={!monthly} onChange={() => setMonthly(false)} />
          Just once
        </label>
        <label>
          <input type="radio" name="often" checked={monthly} onChange={() => setMonthly(true)} />
          Every month
        </label>
      </fieldset>
      {monthly && <p className="note">Stop whenever you like. If a month is missed, it’s skipped, never owed.</p>}
      <Action
        state={state}
        onRun={() => void run()}
        disabled={!amount}
        working="Getting test dollars ready and sending them on Stellar. This usually takes 5 to 20 seconds."
      >
        {amount ? `Add ${formatDollars(amount)}${monthly ? ' a month' : ''}` : 'Add money'}
      </Action>
      <p className="note">
        This is test money, from a test account made for you in this browser. It costs you nothing.
      </p>
    </Dialog>
  );
}
