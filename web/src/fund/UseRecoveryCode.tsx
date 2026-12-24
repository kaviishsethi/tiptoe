import { ownsFund, type Fund } from '@tiptoe/sdk';
import { useState, type FormEvent } from 'react';
import { keyFromCode, parseRecoveryCode } from '../lib/recovery.ts';

/** For a parent on a new browser: the 24 words bring the key back. */
export function UseRecoveryCode({ fund, onCode }: { fund: Fund; onCode: (code: string) => void }) {
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const code = parseRecoveryCode(typed);
    if (!code) setWrong('Those aren’t 24 words that belong together. Check the spelling and the order.');
    else if (!ownsFund(keyFromCode(code), fund)) setWrong('Those words are a key, but not the one for this fund.');
    else onCode(code);
  }

  return (
    <details className="panel wide">
      <summary>Are you the parent? Use your 24 words</summary>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="recovery">Type or paste the words in order. They stay in this browser.</label>
          <textarea
            id="recovery"
            rows={3}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </div>
        <p className="problem" role="status">
          {wrong}
        </p>
        <button type="submit" className="button">
          Use this key
        </button>
      </form>
    </details>
  );
}
