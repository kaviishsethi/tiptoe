import type { Answer } from '@tiptoe/sdk';
import { Lock } from './Icons.tsx';

/** What the contract said to something it should refuse, with the failed transaction to check. */
export function ContractAnswer({ result }: { result: Answer }) {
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
