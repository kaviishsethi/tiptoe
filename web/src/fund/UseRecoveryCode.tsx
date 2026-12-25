import { placeOf } from '@tiptoe/sdk';
import { useState, type FormEvent } from 'react';
import { keyFromCode, parseRecoveryCode } from '../lib/recovery.ts';
import { Dialog } from '../ui/Dialog.tsx';
import type { FundView } from './fundView.ts';

/** For a guardian on a new browser: the 24 words bring their key to it. */
export function UseRecoveryCode({ view, opened = false }: { view: FundView; opened?: boolean }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const code = parseRecoveryCode(typed);
    if (!code) setWrong('Those aren’t 24 words that belong together. Check the spelling and the order.');
    else if (placeOf(keyFromCode(code), view.fund) < 0)
      setWrong('Those words are a key, but not one that opens this fund.');
    else view.remember({ code });
  }

  return (
    <section className="card">
      <h2>Do you have a key to this fund?</h2>
      <p>
        Your 24 words bring it to this browser.{' '}
        {opened
          ? 'Then you can take the money out.'
          : 'Then you can change the plan here, and open the fund on its day.'}
      </p>
      <button type="button" className="button" onClick={() => setOpen(true)}>
        Use my 24 words
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Use your 24 words">
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="recovery">Type or paste them in order. They stay in this browser.</label>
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
      </Dialog>
    </section>
  );
}
