import type { AttackResult } from '@tiptoe/sdk';
import { client } from '../client.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { ContractAnswer } from '../ui/ContractAnswer.tsx';
import type { Attack } from './attacks.ts';

interface AttackRowProps {
  fundId: string;
  attack: Attack;
  result?: AttackResult;
  disabled: boolean;
  onStart: () => void;
  /** Called with nothing when the attempt itself could not be made. */
  onEnd: (result?: AttackResult) => void;
}

export function AttackRow({ fundId, attack, result, disabled, onStart, onEnd }: AttackRowProps) {
  const { state, run } = useAction(async () => {
    onStart();
    let answer: AttackResult | undefined;
    try {
      answer = await client.attack(fundId, attack.kind);
    } finally {
      onEnd(answer);
    }
  });

  return (
    <li className="attack">
      <div>
        <h2>{attack.title}</h2>
        <p>{attack.plan}</p>
      </div>
      <div role="status">{result && <ContractAnswer result={result} />}</div>
      {!result && (
        <Action state={state} onRun={() => void run()} disabled={disabled} working={attack.working}>
          Try it
        </Action>
      )}
    </li>
  );
}
