import { createQuantumKey, type Answer, type QuantumKey } from '@tiptoe/sdk';
import { useState } from 'react';
import { client } from '../client.ts';
import { getGiver } from '../lib/giver.ts';
import { keyFromCode } from '../lib/recovery.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { ContractAnswer } from '../ui/ContractAnswer.tsx';
import type { FundView } from './fundView.ts';

/**
 * Two requests for a demo fund's money that the contract should refuse: a guardian's own key
 * before the date, and a quantum-safe key that does not open the fund. Both are sent for real.
 */
export function TestTheLock({ view }: { view: FundView }) {
  const code = view.record.code!;
  return (
    <section className="lock-test card">
      <h2>Can you open it early?</h2>
      <p>Ask for the money now and see what the contract says. Each try is a real request on Stellar.</p>
      <Try view={view} label="Ask with your key" signing="Signing with your key" makeKey={() => keyFromCode(code)} />
      <Try
        view={view}
        label="Ask with someone else’s key"
        signing="Making a new quantum-safe key, signing with it"
        makeKey={() => createQuantumKey(crypto.getRandomValues(new Uint8Array(32)))}
      />
    </section>
  );
}

interface TryProps {
  view: FundView;
  label: string;
  signing: string;
  makeKey: () => QuantumKey;
}

function Try({ view, label, signing, makeKey }: TryProps) {
  const [answer, setAnswer] = useState<Answer>();
  const { state, run } = useAction(async () => {
    setAnswer(await client.askEarly({ fundId: view.fund.id, to: getGiver().address, key: makeKey() }));
    // The refusal joins the fund's activity.
    void view.refresh();
  });
  if (answer) return <ContractAnswer result={answer} />;
  return (
    <Action
      state={state}
      onRun={() => void run()}
      quiet
      working={`${signing} and asking for the money. This usually takes 5 to 20 seconds.`}
    >
      {label}
    </Action>
  );
}
