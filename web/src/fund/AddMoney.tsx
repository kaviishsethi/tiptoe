import { useState } from 'react';
import { client } from '../client.ts';
import { ensureTestDollars, getGiver } from '../lib/giver.ts';
import { formatDollars, parseDollars } from '../lib/money.ts';
import { possessive } from '../lib/names.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { AmountField } from '../ui/AmountField.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { Segments } from '../ui/Segments.tsx';
import type { FundView } from './fundView.ts';

interface AddMoneyFormProps {
  view: FundView;
  /** What to start with. */
  first?: { amount: number; monthly: boolean };
  onSent?: () => void;
}

export function AddMoneyForm({ view, first = { amount: 50, monthly: false }, onSent }: AddMoneyFormProps) {
  const { fund, record, confirm } = view;
  const [typed, setTyped] = useState(String(first.amount));
  const [monthly, setMonthly] = useState(first.monthly);
  const amount = parseDollars(typed);

  const { state, run } = useAction(async () => {
    const input = { fundId: fund.id, amount: amount!, giver: getGiver() };
    await ensureTestDollars(amount!);
    const tx = monthly ? await client.startMonthly(input) : await client.deposit(input);
    onSent?.();
    await confirm(
      monthly
        ? `${formatDollars(amount!)} a month is set up.`
        : `${formatDollars(amount!)} is in ${possessive(record.name)} fund.`,
      tx,
    );
  });

  return (
    <div className="add-form">
      <Segments
        label="How often?"
        options={[
          { value: 'once', text: 'Just once' },
          { value: 'monthly', text: 'Every month' },
        ]}
        value={monthly ? 'monthly' : 'once'}
        onChange={(next) => setMonthly(next === 'monthly')}
      />
      <AmountField label="Amount" value={typed} onChange={setTyped} suggestions={[25, 50, 100, 500]} />
      <Action
        state={state}
        onRun={() => void run()}
        disabled={!amount}
        working="Getting test dollars ready and sending them on Stellar. This usually takes 5 to 20 seconds."
      >
        {amount ? `Add ${formatDollars(amount)}${monthly ? ' a month' : ''}` : 'Add money'}
      </Action>
      <p className="note">
        {monthly && 'Stop whenever you like. A missed month is skipped, never owed. '}
        This is test money and costs you nothing.
      </p>
    </div>
  );
}

interface AddMoneyProps extends Pick<AddMoneyFormProps, 'view' | 'first'> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddMoney({ view, first, open, onOpenChange }: AddMoneyProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Add to ${possessive(view.record.name).replace('This', 'this')} fund`}
    >
      <AddMoneyForm view={view} first={first} onSent={() => onOpenChange(false)} />
    </Dialog>
  );
}
