import type { GuardianKeys, TxResult } from '@tiptoe/sdk';
import { useState } from 'react';
import { client } from '../client.ts';
import { inviteLink } from '../lib/invite.ts';
import { keyFromCode, newRecoveryCode } from '../lib/recovery.ts';
import { useAction } from '../lib/useAction.ts';
import { CodeWords, SaveWords } from '../start/RecoveryCode.tsx';
import { Action } from '../ui/Action.tsx';
import { CopyButton } from '../ui/CopyButton.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { Lock } from '../ui/Icons.tsx';
import type { FundView } from './fundView.ts';

const SIGNING = 'Signing with your key and changing who can open the fund. This usually takes 5 to 20 seconds.';

/** Gives a second guardian a key, replaces one they lost, or removes it. */
export function SecondKey({ view }: { view: FundView }) {
  const { fund, record, mine, refresh, confirm } = view;
  const [open, setOpen] = useState(false);
  // Kept until they are signed for, so closing the dialog never leaves somebody with the wrong words.
  const [words, setWords] = useState<string | null>(null);
  const [added, setAdded] = useState<TxResult | null>(null);
  const two = fund.keys.length > 1;

  const sign = (keys: GuardianKeys) => client.setKeys({ fundId: fund.id, keys, key: keyFromCode(record.code!) });
  const add = useAction(async () => {
    const ours = fund.keys[mine]!;
    const theirs = keyFromCode(words!).publicKey;
    // Each keeps their place: the first is the parent's.
    setAdded(await sign(mine === 0 ? [ours, theirs] : [theirs, ours]));
    setWords(null);
    await refresh();
  });
  const remove = useAction(async () => {
    const tx = await sign([fund.keys[mine]!]);
    setOpen(false);
    await confirm('Their key no longer opens this fund. Yours is the only one.', tx);
  });

  const show = (next: boolean) => {
    setOpen(next);
    if (next) setAdded(null);
  };

  return (
    <>
      <button type="button" className={two ? 'text-link' : 'button small quiet'} onClick={() => show(true)}>
        {two ? 'Replace or remove this key' : 'Add a second guardian'}
      </button>
      <Dialog
        open={open}
        onOpenChange={show}
        title={
          added ? 'Now try it together' : words ? 'Their 24 words' : two ? 'The other key' : 'Add a second guardian'
        }
      >
        {added ? (
          <>
            <p>
              Their key opens this fund too. On their own phone or computer, they open the link below, go to <b>Plan</b>{' '}
              and choose <b>Use my 24 words</b>. Do it while you’re together, so you both know the words are right.
            </p>
            <div className="field">
              <label htmlFor="guardian-link">The fund’s link</label>
              <input
                id="guardian-link"
                readOnly
                value={inviteLink(record)}
                onFocus={(event) => event.target.select()}
              />
            </div>
            <div className="actions">
              <CopyButton text={inviteLink(record)} label="Copy link" />
              <a className="text-link" href={added.url} target="_blank" rel="noreferrer">
                See it on Stellar
              </a>
            </div>
          </>
        ) : words ? (
          <>
            <p>
              Write these down and hand them over in person. <b>This is the only time they’re shown.</b> Once you sign,
              this browser forgets them.
            </p>
            <CodeWords code={words} />
            <div className="actions">
              <SaveWords code={words} />
            </div>
            <Action state={add.state} onRun={() => void add.run()} working={SIGNING}>
              They have them, add the key
            </Action>
            <p className="locked">
              <Lock /> Needs your quantum-safe key
            </p>
          </>
        ) : (
          <>
            {two ? (
              <p>
                <b>Either key alone can open this fund.</b> If the other guardian lost theirs, make them a new one. The
                old one stops working once you sign.
              </p>
            ) : (
              <>
                <p>
                  Someone who can step in if you lose your key, or if something happens to you. They get a key of their
                  own.
                </p>
                <p>
                  <b>Either key alone can open the fund.</b> Each of you can change the plan, pause trading and take the
                  money out once the date has passed, without asking the other. Each can also remove the other’s key. So
                  choose someone you’d trust with all of it.
                </p>
              </>
            )}
            <div className="actions">
              <button type="button" className="button" onClick={() => setWords(newRecoveryCode())}>
                {two ? 'Make them a new key' : 'Make their key'}
              </button>
              {two && (
                <Action state={remove.state} onRun={() => void remove.run()} quiet working={SIGNING}>
                  Remove their key
                </Action>
              )}
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
