import type { AttackResult } from '@tiptoe/sdk';
import { client } from '../client.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { Lock } from '../ui/Icons.tsx';
import type { ATTACKS } from './attacks.ts';

interface AttackRowProps {
  fundId: string;
  attack: (typeof ATTACKS)[number];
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
      <div role="status">{result && <Answer result={result} />}</div>
      {!result && (
        <Action
          state={state}
          onRun={() => void run()}
          disabled={disabled}
          working="Signing with the AI’s key and asking the contract…"
        >
          Try it
        </Action>
      )}
    </li>
  );
}

function Answer({ result }: { result: AttackResult }) {
  return (
    <div className="answer">
      {result.blocked ? (
        <p className="stamp">
          <Lock /> Blocked
        </p>
      ) : (
        <p className="stamp through">Not blocked</p>
      )}
      <p>{result.text}</p>
      <p className="contract-says">
        The contract answered <code>{result.error}</code>
        {result.tx ? (
          <a href={result.tx.url} target="_blank" rel="noreferrer">
            See the failed try on Stellar
          </a>
        ) : (
          <span>Stellar’s dry run refused it, so it never reached the ledger.</span>
        )}
      </p>
    </div>
  );
}
