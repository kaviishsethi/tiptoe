import { useState, type FormEvent } from 'react';
import { parseRecoveryCode } from '../lib/recovery.ts';

/** For a parent on a new browser: the 24 words bring the key back. */
export function UseRecoveryCode({ onCode }: { onCode: (code: string) => void }) {
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const code = parseRecoveryCode(typed);
    if (code) onCode(code);
    else setWrong(true);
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
          {wrong && 'Those aren’t 24 words that belong together. Check the spelling and the order.'}
        </p>
        <button type="submit" className="button">
          Use this key
        </button>
      </form>
    </details>
  );
}
